"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  ChevronRight,
  Download,
  ExternalLink,
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  Grid3X3,
  HardDrive,
  List,
  MoreVertical,
  Pencil,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/providers/UserContext";
import { FOLDER_COLOR_STYLES } from "@/lib/constants";
import { formatDate, formatFileSize } from "@/lib/format";
import { validateUploadFile } from "@/lib/validations";
import type { DocumentRecord, Folder } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface UploadProgressItem {
  id: string;
  name: string;
  size: number;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

type DriveSection = "drive" | "favourites" | "trash";

function getDocIcon(fileType: string) {
  const ext = fileType.toLowerCase();
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) {
    return { Icon: FileImage, cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" };
  }
  if (["xls", "xlsx", "csv"].includes(ext)) {
    return { Icon: FileSpreadsheet, cls: "bg-green-500/10 text-green-600 dark:text-green-400" };
  }
  if (ext === "pdf") {
    return { Icon: FileText, cls: "bg-rose-500/10 text-rose-600 dark:text-rose-400" };
  }
  if (ext === "zip") {
    return { Icon: FileArchive, cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400" };
  }
  if (["doc", "docx", "txt", "md", "json"].includes(ext)) {
    return { Icon: FileText, cls: "bg-blue-500/10 text-blue-600 dark:text-blue-400" };
  }
  return { Icon: File, cls: "bg-slate-500/10 text-slate-600 dark:text-slate-400" };
}

export function DocumentManagerClient({
  initialFolders,
  initialDocuments,
}: {
  initialFolders: Folder[];
  initialDocuments: DocumentRecord[];
}) {
  const searchParams = useSearchParams();
  const { settings } = useUser();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [folders, setFolders] = useState<Folder[]>(initialFolders);
  const [documents, setDocuments] = useState<DocumentRecord[]>(initialDocuments);
  const [section, setSection] = useState<DriveSection>("drive");
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Search, Filter, Sort
  const [searchQuery, setSearchQuery] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState("all");
  const [folderFilter, setFolderFilter] = useState("current");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "name" | "size">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Drag & Drop + Upload progress
  const [isDragging, setIsDragging] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<UploadProgressItem[]>([]);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploadTargetFolder, setUploadTargetFolder] = useState<string>("current");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  // Folder Create / Rename Dialog
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [folderNameInput, setFolderNameInput] = useState("");
  const [folderColorInput, setFolderColorInput] = useState("indigo");

  // Preview & Details Dialog
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [previewSignedUrl, setPreviewSignedUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editFolderId, setEditFolderId] = useState<string>("root");
  const [savingDoc, setSavingDoc] = useState(false);

  // Move Document Dialog
  const [moveDoc, setMoveDoc] = useState<DocumentRecord | null>(null);
  const [moveTargetFolderId, setMoveTargetFolderId] = useState<string>("root");

  const refreshData = useCallback(async () => {
    const [fRes, dRes] = await Promise.all([
      fetch("/api/folders"),
      fetch("/api/documents?view=all"),
    ]);
    if (fRes.ok) {
      const fBody = await fRes.json();
      setFolders(fBody.folders ?? []);
    }
    if (dRes.ok) {
      const dBody = await dRes.json();
      const activeDocs = dBody.documents ?? [];
      const tRes = await fetch("/api/documents?view=trash");
      const trashDocs = tRes.ok ? (await tRes.json()).documents ?? [] : [];
      setDocuments([...activeDocs, ...trashDocs]);
    }
  }, []);

  const openPreview = useCallback(async (doc: DocumentRecord) => {
    setPreviewDoc(doc);
    setEditName(doc.name);
    setEditDesc(doc.description || "");
    setEditTags((doc.tags || []).join(", "));
    setEditFolderId(doc.folder_id || "root");
    setPreviewSignedUrl(null);
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/documents/${doc.id}`);
      const body = await res.json();
      if (res.ok && body.signedUrl) {
        setPreviewSignedUrl(body.signedUrl);
      } else {
        toast.error(body.error || "Unable to load preview");
      }
    } catch {
      toast.error("Unable to load preview");
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  // Handle ?preview=<id> deep-link from Dashboard or Global Search
  useEffect(() => {
    const previewId = searchParams.get("preview");
    if (previewId) {
      const found = documents.find((d) => d.id === previewId);
      if (found) {
        openPreview(found);
      }
    }
  }, [searchParams, documents, openPreview]);

  const folderMap = useMemo(() => {
    const map = new Map<string, Folder>();
    folders.forEach((f) => map.set(f.id, f));
    return map;
  }, [folders]);

  const breadcrumbs = useMemo(() => {
    const trail: Folder[] = [];
    let cursor = currentFolderId;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      const folder = folderMap.get(cursor);
      if (!folder) break;
      trail.unshift(folder);
      cursor = folder.parent_id;
    }
    return trail;
  }, [currentFolderId, folderMap]);

  const visibleFolders = useMemo(() => {
    if (section !== "drive") return [];
    if (searchQuery.trim() || fileTypeFilter !== "all" || folderFilter !== "current" || dateFrom || dateTo) {
      return [];
    }
    return folders.filter((f) => f.parent_id === currentFolderId);
  }, [folders, section, currentFolderId, searchQuery, fileTypeFilter, folderFilter, dateFrom, dateTo]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = documents.filter((doc) => {
      if (section === "trash") {
        if (!doc.is_deleted) return false;
      } else {
        if (doc.is_deleted) return false;
        if (section === "favourites" && !doc.is_favourite) return false;
      }

      if (section === "drive") {
        if (folderFilter === "current") {
          // When searching/filtering globally, show across folders unless inside a specific folder without search
          if (!q && fileTypeFilter === "all" && !dateFrom && !dateTo) {
            if (doc.folder_id !== currentFolderId) return false;
          } else if (currentFolderId && doc.folder_id !== currentFolderId) {
            return false;
          }
        } else if (folderFilter === "root") {
          if (doc.folder_id !== null) return false;
        } else if (folderFilter !== "all") {
          if (doc.folder_id !== folderFilter) return false;
        }
      }

      if (q) {
        const hay = `${doc.name} ${doc.description} ${(doc.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (fileTypeFilter !== "all") {
        const ext = doc.file_type.toLowerCase();
        if (fileTypeFilter === "image" && !["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) {
          return false;
        } else if (fileTypeFilter === "spreadsheet" && !["xls", "xlsx", "csv"].includes(ext)) {
          return false;
        } else if (fileTypeFilter === "document" && !["doc", "docx", "txt", "md", "json"].includes(ext)) {
          return false;
        } else if (fileTypeFilter === "pdf" && ext !== "pdf") {
          return false;
        }
      }

      const uploadDay = doc.created_at.slice(0, 10);
      if (dateFrom && uploadDay < dateFrom) return false;
      if (dateTo && uploadDay > dateTo) return false;

      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "name") {
        cmp = a.name.localeCompare(b.name);
      } else if (sortBy === "size") {
        cmp = a.file_size - b.file_size;
      } else {
        cmp = a.created_at.localeCompare(b.created_at);
      }
      return sortOrder === "asc" ? cmp : -cmp;
    });

    return list;
  }, [
    documents,
    section,
    folderFilter,
    currentFolderId,
    searchQuery,
    fileTypeFilter,
    dateFrom,
    dateTo,
    sortBy,
    sortOrder,
  ]);

  function uploadFilesWithProgress(
    files: File[],
    targetFolderId: string | null,
    description = "",
    tags = ""
  ) {
    if (files.length === 0) return;

    const validFiles: File[] = [];
    for (const file of files) {
      const check = validateUploadFile(
        { name: file.name, type: file.type, size: file.size },
        "document"
      );
      if (!check.valid) {
        toast.error(check.error);
      } else {
        validFiles.push(file);
      }
    }

    if (validFiles.length === 0) return;

    const queueItems: UploadProgressItem[] = validFiles.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: file.name,
      size: file.size,
      progress: 0,
      status: "uploading",
    }));

    setUploadQueue((prev) => [...queueItems, ...prev]);

    validFiles.forEach((file, index) => {
      const queueId = queueItems[index].id;
      const formData = new FormData();
      formData.append("file", file);
      if (targetFolderId) formData.append("folder_id", targetFolderId);
      if (description) formData.append("description", description);
      if (tags) formData.append("tags", tags);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/documents");

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.round((event.loaded / event.total) * 100);
          setUploadQueue((prev) =>
            prev.map((item) =>
              item.id === queueId ? { ...item, progress: pct } : item
            )
          );
        }
      };

      xhr.onload = () => {
        try {
          const resBody = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300 && resBody.document) {
            setUploadQueue((prev) =>
              prev.map((item) =>
                item.id === queueId
                  ? { ...item, progress: 100, status: "done" }
                  : item
              )
            );
            setDocuments((prev) => [resBody.document, ...prev]);
            toast.success(`Uploaded "${file.name}"`);
          } else {
            const msg = resBody.error || "Upload failed";
            setUploadQueue((prev) =>
              prev.map((item) =>
                item.id === queueId
                  ? { ...item, status: "error", error: msg }
                  : item
              )
            );
            toast.error(msg);
          }
        } catch {
          setUploadQueue((prev) =>
            prev.map((item) =>
              item.id === queueId
                ? { ...item, status: "error", error: "Upload failed" }
                : item
            )
          );
        }
      };

      xhr.onerror = () => {
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.id === queueId
              ? { ...item, status: "error", error: "Network error during upload" }
              : item
          )
        );
      };

      xhr.send(formData);
    });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      uploadFilesWithProgress(dropped, currentFolderId);
    }
  }

  async function handleSaveFolder(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = folderNameInput.trim();
    if (!trimmed) return;

    try {
      if (editingFolder) {
        const res = await fetch(`/api/folders/${editingFolder.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmed, color: folderColorInput }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "Failed to rename folder");
        setFolders((prev) =>
          prev.map((f) => (f.id === editingFolder.id ? body.folder : f))
        );
        toast.success("Folder updated");
      } else {
        const res = await fetch("/api/folders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmed,
            parent_id: currentFolderId,
            color: folderColorInput,
          }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "Failed to create folder");
        setFolders((prev) => [...prev, body.folder]);
        toast.success("Folder created");
      }
      setFolderDialogOpen(false);
      setEditingFolder(null);
      setFolderNameInput("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Folder action failed");
    }
  }

  async function handleDeleteFolder(folder: Folder) {
    const confirmed = window.confirm(
      `Delete folder "${folder.name}"? Any documents inside will be moved up safely.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/folders/${folder.id}`, {
        method: "DELETE",
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to delete folder");
      if (currentFolderId === folder.id) {
        setCurrentFolderId(folder.parent_id);
      }
      await refreshData();
      toast.success(`Folder "${folder.name}" deleted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function handleDownload(doc: DocumentRecord) {
    try {
      const res = await fetch(`/api/documents/${doc.id}?download=true`);
      const body = await res.json();
      if (!res.ok || !body.signedUrl) {
        throw new Error(body.error || "Unable to download file");
      }
      const a = document.createElement("a");
      a.href = body.signedUrl;
      a.download = doc.name;
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    }
  }

  async function handleToggleFavourite(doc: DocumentRecord) {
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_favourite: !doc.is_favourite }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Update failed");
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? body.document : d))
      );
      if (previewDoc?.id === doc.id) setPreviewDoc(body.document);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function handleTrashOrRestore(doc: DocumentRecord, moveToTrash: boolean) {
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_deleted: moveToTrash }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Action failed");
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? body.document : d))
      );
      if (previewDoc?.id === doc.id) setPreviewDoc(null);
      toast.success(moveToTrash ? "Moved to Recycle Bin" : "Document restored");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  async function handlePermanentDelete(doc: DocumentRecord) {
    const confirmed = window.confirm(
      `Permanently delete "${doc.name}"? This cannot be undone.`
    );
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "DELETE",
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Delete failed");
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      if (previewDoc?.id === doc.id) setPreviewDoc(null);
      toast.success("Document permanently deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function handleSaveDocDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!previewDoc) return;
    setSavingDoc(true);
    try {
      const tags = editTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch(`/api/documents/${previewDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc,
          tags,
          folder_id: editFolderId === "root" ? null : editFolderId,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to update details");
      setDocuments((prev) =>
        prev.map((d) => (d.id === previewDoc.id ? body.document : d))
      );
      setPreviewDoc(body.document);
      toast.success("Document details saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSavingDoc(false);
    }
  }

  async function handleMoveDocSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!moveDoc) return;
    try {
      const res = await fetch(`/api/documents/${moveDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folder_id: moveTargetFolderId === "root" ? null : moveTargetFolderId,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Move failed");
      setDocuments((prev) =>
        prev.map((d) => (d.id === moveDoc.id ? body.document : d))
      );
      setMoveDoc(null);
      toast.success("Document moved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Move failed");
    }
  }

  const activeCount = documents.filter((d) => !d.is_deleted).length;
  const favCount = documents.filter((d) => !d.is_deleted && d.is_favourite).length;
  const trashCount = documents.filter((d) => d.is_deleted).length;

  return (
    <div
      className="space-y-6"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Document Drive</h1>
          <p className="text-sm text-muted-foreground">
            Private, encrypted cloud storage organized into your personal folders
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setEditingFolder(null);
              setFolderNameInput("");
              setFolderColorInput("indigo");
              setFolderDialogOpen(true);
            }}
          >
            <FolderPlus className="h-4 w-4" />
            New Folder
          </Button>
          <Button
            onClick={() => {
              setUploadTargetFolder(currentFolderId || "root");
              setPendingFiles([]);
              setUploadDescription("");
              setUploadTags("");
              setUploadModalOpen(true);
            }}
          >
            <Upload className="h-4 w-4" />
            Upload Files
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) {
                uploadFilesWithProgress(files, currentFolderId);
              }
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {/* Drive Sections & Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={section === "drive" ? "default" : "ghost"}
            onClick={() => {
              setSection("drive");
              setFolderFilter("current");
            }}
          >
            <HardDrive className="h-4 w-4" />
            My Drive ({activeCount})
          </Button>
          <Button
            size="sm"
            variant={section === "favourites" ? "default" : "ghost"}
            onClick={() => setSection("favourites")}
          >
            <Star className="h-4 w-4" />
            Favourites ({favCount})
          </Button>
          <Button
            size="sm"
            variant={section === "trash" ? "default" : "ghost"}
            onClick={() => setSection("trash")}
          >
            <Trash2 className="h-4 w-4" />
            Recycle Bin ({trashCount})
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant={viewMode === "grid" ? "secondary" : "ghost"}
            onClick={() => setViewMode("grid")}
            aria-label="Grid view"
          >
            <Grid3X3 className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant={viewMode === "list" ? "secondary" : "ghost"}
            onClick={() => setViewMode("list")}
            aria-label="List view"
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Breadcrumbs */}
      {section === "drive" && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <button
            onClick={() => setCurrentFolderId(null)}
            className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
              currentFolderId === null
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            My Drive
          </button>
          {breadcrumbs.map((crumb) => (
            <React.Fragment key={crumb.id}>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
              <button
                onClick={() => setCurrentFolderId(crumb.id)}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  currentFolderId === crumb.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {crumb.name}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by document name, tag, or note..."
              className="pl-9"
            />
          </div>

          <Select value={fileTypeFilter} onValueChange={setFileTypeFilter}>
            <SelectTrigger>
              <SelectValue placeholder="File Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All File Types</SelectItem>
              <SelectItem value="pdf">PDF</SelectItem>
              <SelectItem value="image">Images (JPG, PNG, WEBP)</SelectItem>
              <SelectItem value="document">Docs & Text (DOCX, TXT)</SelectItem>
              <SelectItem value="spreadsheet">Sheets (XLSX, CSV)</SelectItem>
            </SelectContent>
          </Select>

          <Select value={folderFilter} onValueChange={setFolderFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Folder Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="current">Current Folder</SelectItem>
              <SelectItem value="all">All Folders</SelectItem>
              <SelectItem value="root">Root Only</SelectItem>
              {folders.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="From date"
              className="text-xs"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="To date"
              className="text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Select
              value={sortBy}
              onValueChange={(v) => setSortBy(v as "date" | "name" | "size")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date">Sort: Date</SelectItem>
                <SelectItem value="name">Sort: Name</SelectItem>
                <SelectItem value="size">Sort: Size</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
              }
              title={`Order: ${sortOrder === "asc" ? "Ascending" : "Descending"}`}
            >
              <ArrowUpDown className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Drag and drop overlay hint */}
      {isDragging && (
        <div className="rounded-2xl border-2 border-dashed border-primary bg-primary/5 p-8 text-center">
          <Upload className="mx-auto h-8 w-8 text-primary mb-2" />
          <p className="font-semibold text-primary">
            Drop files here to upload into{" "}
            {currentFolderId
              ? folderMap.get(currentFolderId)?.name || "folder"
              : "My Drive"}
          </p>
        </div>
      )}

      {/* Upload Progress Queue */}
      {uploadQueue.length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Upload Progress</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setUploadQueue((prev) =>
                    prev.filter((item) => item.status === "uploading")
                  )
                }
              >
                Clear finished
              </Button>
            </div>
            <div className="space-y-2.5">
              {uploadQueue.map((item) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium truncate max-w-xs">
                      {item.name} ({formatFileSize(item.size)})
                    </span>
                    <span
                      className={
                        item.status === "error"
                          ? "text-destructive"
                          : item.status === "done"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground"
                      }
                    >
                      {item.status === "error"
                        ? item.error
                        : item.status === "done"
                        ? "Completed"
                        : `${item.progress}%`}
                    </span>
                  </div>
                  <Progress value={item.progress} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Folders Grid */}
      {visibleFolders.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Folders
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {visibleFolders.map((folder) => {
              const colorCls =
                FOLDER_COLOR_STYLES[folder.color] || FOLDER_COLOR_STYLES.indigo;
              const docCount = documents.filter(
                (d) => !d.is_deleted && d.folder_id === folder.id
              ).length;
              return (
                <div
                  key={folder.id}
                  className="group flex items-center justify-between rounded-2xl border bg-card p-3.5 hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer"
                  onClick={() => setCurrentFolderId(folder.id)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${colorCls}`}
                    >
                      <FolderIcon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {folder.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {docCount} file{docCount === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DropdownMenuItem
                        onClick={() => {
                          setEditingFolder(folder);
                          setFolderNameInput(folder.name);
                          setFolderColorInput(folder.color || "indigo");
                          setFolderDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                        Rename Folder
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => handleDeleteFolder(folder)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete Folder
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Documents List / Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {section === "trash"
              ? "Deleted Files (Recycle Bin)"
              : section === "favourites"
              ? "Favourite Documents"
              : "Files"}
          </h2>
          <span className="text-xs text-muted-foreground">
            {filteredDocuments.length} document
            {filteredDocuments.length === 1 ? "" : "s"}
          </span>
        </div>

        {filteredDocuments.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center space-y-3">
              <File className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <div className="space-y-1">
                <p className="font-medium">No documents here</p>
                <p className="text-sm text-muted-foreground">
                  {section === "trash"
                    ? "Your Recycle Bin is empty."
                    : "Drag and drop files here or click Upload Files to add documents."}
                </p>
              </div>
              {section === "drive" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" />
                  Quick Upload
                </Button>
              )}
            </CardContent>
          </Card>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredDocuments.map((doc) => {
              const { Icon, cls } = getDocIcon(doc.file_type);
              const folderName = doc.folder_id
                ? folderMap.get(doc.folder_id)?.name
                : "Root";
              return (
                <Card
                  key={doc.id}
                  className="group hover:border-primary/40 hover:shadow-md transition-all cursor-pointer"
                  onClick={() => openPreview(doc)}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${cls}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!doc.is_deleted && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleToggleFavourite(doc)}
                            aria-label="Toggle favourite"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                doc.is_favourite
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-muted-foreground"
                              }`}
                            />
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openPreview(doc)}>
                              <ExternalLink className="h-4 w-4" />
                              Preview & Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDownload(doc)}>
                              <Download className="h-4 w-4" />
                              Download
                            </DropdownMenuItem>
                            {!doc.is_deleted ? (
                              <>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setMoveDoc(doc);
                                    setMoveTargetFolderId(doc.folder_id || "root");
                                  }}
                                >
                                  <FolderInput className="h-4 w-4" />
                                  Move to Folder
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => handleTrashOrRestore(doc, true)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Move to Trash
                                </DropdownMenuItem>
                              </>
                            ) : (
                              <>
                                <DropdownMenuItem
                                  onClick={() => handleTrashOrRestore(doc, false)}
                                >
                                  <RotateCcw className="h-4 w-4" />
                                  Restore
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => handlePermanentDelete(doc)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Delete Permanently
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div>
                      <p className="font-semibold text-sm truncate" title={doc.name}>
                        {doc.name}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {doc.file_type.toUpperCase()} • {formatFileSize(doc.file_size)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t">
                      <span className="truncate max-w-[120px]">
                        {folderName || "Root"}
                      </span>
                      <span>{formatDate(doc.created_at, settings.date_format)}</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <div className="divide-y">
              {filteredDocuments.map((doc) => {
                const { Icon, cls } = getDocIcon(doc.file_type);
                const folderName = doc.folder_id
                  ? folderMap.get(doc.folder_id)?.name
                  : "Root";
                return (
                  <div
                    key={doc.id}
                    onClick={() => openPreview(doc)}
                    className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-muted/40 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cls}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{doc.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {folderName} • {doc.file_type.toUpperCase()} •{" "}
                          {formatFileSize(doc.file_size)}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="hidden sm:inline text-xs text-muted-foreground">
                        {formatDate(doc.created_at, settings.date_format)}
                      </span>
                      {!doc.is_deleted && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleToggleFavourite(doc)}
                        >
                          <Star
                            className={`h-4 w-4 ${
                              doc.is_favourite
                                ? "fill-amber-400 text-amber-400"
                                : "text-muted-foreground"
                            }`}
                          />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleDownload(doc)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      {doc.is_deleted ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleTrashOrRestore(doc, false)}
                            title="Restore"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => handlePermanentDelete(doc)}
                            title="Delete Permanently"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => handleTrashOrRestore(doc, true)}
                          title="Move to Trash"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>

      {/* Upload Modal */}
      <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Documents</DialogTitle>
            <DialogDescription>
              Select one or multiple files (PDF, DOCX, XLSX, CSV, TXT, JPG, PNG,
              WEBP, ZIP — up to 25 MB each).
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (pendingFiles.length === 0) {
                toast.error("Please select files to upload.");
                return;
              }
              const target =
                uploadTargetFolder === "root" ? null : uploadTargetFolder;
              uploadFilesWithProgress(
                pendingFiles,
                target,
                uploadDescription,
                uploadTags
              );
              setUploadModalOpen(false);
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label>Destination Folder</Label>
              <Select
                value={uploadTargetFolder}
                onValueChange={setUploadTargetFolder}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="root">My Drive (Root)</SelectItem>
                  {folders.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="doc-upload-input">Select Files</Label>
              <Input
                id="doc-upload-input"
                type="file"
                multiple
                onChange={(e) =>
                  setPendingFiles(Array.from(e.target.files ?? []))
                }
              />
              {pendingFiles.length > 0 && (
                <div className="rounded-lg border bg-muted/40 p-2.5 text-xs space-y-1 max-h-28 overflow-y-auto">
                  {pendingFiles.map((f, i) => (
                    <div key={`${f.name}-${i}`} className="flex justify-between">
                      <span className="truncate">{f.name}</span>
                      <span className="text-muted-foreground shrink-0 ml-2">
                        {formatFileSize(f.size)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="upload-tags">Tags (comma-separated, optional)</Label>
              <Input
                id="upload-tags"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder="e.g., passport, 2026, tax"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="upload-desc">Description (optional)</Label>
              <Textarea
                id="upload-desc"
                rows={2}
                value={uploadDescription}
                onChange={(e) => setUploadDescription(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Start Upload</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Folder Create / Rename Dialog */}
      <Dialog open={folderDialogOpen} onOpenChange={setFolderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingFolder ? "Rename Folder" : "Create New Folder"}
            </DialogTitle>
            <DialogDescription>
              {editingFolder
                ? "Update the folder name or color."
                : currentFolderId
                ? `Creating subfolder inside "${folderMap.get(currentFolderId)?.name}"`
                : "Create a folder in My Drive."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveFolder} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="folder-name-input">Folder Name</Label>
              <Input
                id="folder-name-input"
                value={folderNameInput}
                onChange={(e) => setFolderNameInput(e.target.value)}
                placeholder="e.g., Medical Reports"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Folder Color</Label>
              <Select
                value={folderColorInput}
                onValueChange={setFolderColorInput}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="indigo">Indigo</SelectItem>
                  <SelectItem value="blue">Blue</SelectItem>
                  <SelectItem value="emerald">Emerald</SelectItem>
                  <SelectItem value="amber">Amber</SelectItem>
                  <SelectItem value="violet">Violet</SelectItem>
                  <SelectItem value="rose">Rose</SelectItem>
                  <SelectItem value="slate">Slate</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFolderDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                {editingFolder ? "Save Changes" : "Create Folder"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Move Document Dialog */}
      <Dialog
        open={Boolean(moveDoc)}
        onOpenChange={(open) => !open && setMoveDoc(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move Document</DialogTitle>
            <DialogDescription>
              Choose a destination folder for &ldquo;{moveDoc?.name}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleMoveDocSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Destination Folder</Label>
              <Select
                value={moveTargetFolderId}
                onValueChange={setMoveTargetFolderId}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="root">My Drive (Root)</SelectItem>
                  {folders.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMoveDoc(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Move Document</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Document Preview & Details Modal */}
      <Dialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => !open && setPreviewDoc(null)}
      >
        <DialogContent className="sm:max-w-4xl">
          {previewDoc && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 pr-8">
                  <span className="truncate">{previewDoc.name}</span>
                  <Badge variant="secondary">
                    {previewDoc.file_type.toUpperCase()}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  Size: {formatFileSize(previewDoc.file_size)} • Uploaded{" "}
                  {formatDate(previewDoc.created_at, settings.date_format)}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
                {/* Preview Pane */}
                <div className="lg:col-span-3 rounded-xl border bg-muted/30 min-h-[320px] flex items-center justify-center overflow-hidden">
                  {previewLoading ? (
                    <p className="text-sm text-muted-foreground">
                      Loading secure preview...
                    </p>
                  ) : !previewSignedUrl ? (
                    <p className="text-sm text-muted-foreground">
                      Preview unavailable
                    </p>
                  ) : previewDoc.file_type.toLowerCase() === "pdf" ? (
                    <iframe
                      src={previewSignedUrl}
                      title={previewDoc.name}
                      className="w-full h-[420px] border-0"
                    />
                  ) : ["jpg", "jpeg", "png", "webp", "gif"].includes(
                      previewDoc.file_type.toLowerCase()
                    ) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewSignedUrl}
                      alt={previewDoc.name}
                      className="max-h-[420px] w-auto object-contain rounded-lg"
                    />
                  ) : (
                    <div className="p-6 text-center space-y-3">
                      <FileText className="mx-auto h-12 w-12 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        In-browser preview is available for PDFs and images.
                        Download this {previewDoc.file_type.toUpperCase()} file to open it locally.
                      </p>
                      <Button onClick={() => handleDownload(previewDoc)}>
                        <Download className="h-4 w-4" />
                        Download File
                      </Button>
                    </div>
                  )}
                </div>

                {/* Details & Edit Form */}
                <form
                  onSubmit={handleSaveDocDetails}
                  className="lg:col-span-2 space-y-3"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="doc-edit-name">Document Name</Label>
                    <Input
                      id="doc-edit-name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Folder</Label>
                    <Select
                      value={editFolderId}
                      onValueChange={setEditFolderId}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="root">My Drive (Root)</SelectItem>
                        {folders.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="doc-edit-tags">Tags (comma-separated)</Label>
                    <Input
                      id="doc-edit-tags"
                      value={editTags}
                      onChange={(e) => setEditTags(e.target.value)}
                      placeholder="identity, certificate, 2026"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="doc-edit-desc">Description</Label>
                    <Textarea
                      id="doc-edit-desc"
                      rows={3}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button type="submit" size="sm" disabled={savingDoc}>
                      {savingDoc ? "Saving..." : "Save Details"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownload(previewDoc)}
                    >
                      <Download className="h-4 w-4" />
                      Download
                    </Button>
                    {!previewDoc.is_deleted ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => handleTrashOrRestore(previewDoc, true)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Trash
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => handleTrashOrRestore(previewDoc, false)}
                      >
                        <RotateCcw className="h-4 w-4" />
                        Restore
                      </Button>
                    )}
                  </div>
                </form>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
