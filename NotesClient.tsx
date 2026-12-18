"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Pencil,
  Pin,
  Plus,
  Search,
  Star,
  StickyNote,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/providers/UserContext";
import { DEFAULT_NOTE_CATEGORIES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { Note } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export function NotesClient({ initialNotes }: { initialNotes: Note[] }) {
  const searchParams = useSearchParams();
  const { settings } = useUser();

  const [notes, setNotes] = useState<Note[]>(initialNotes);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [onlyFavourites, setOnlyFavourites] = useState(false);

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("General");
  const [customCategory, setCustomCategory] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isFavourite, setIsFavourite] = useState(false);

  const allCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_NOTE_CATEGORIES);
    notes.forEach((n) => {
      if (n.category) set.add(n.category);
    });
    return Array.from(set);
  }, [notes]);

  function openEdit(note: Note) {
    setEditing(note);
    setTitle(note.title);
    setContent(note.content || "");
    setCategory(note.category || "General");
    setCustomCategory("");
    setIsPinned(note.is_pinned);
    setIsFavourite(note.is_favourite);
    setModalOpen(true);
  }

  useEffect(() => {
    const openId = searchParams.get("open");
    if (openId) {
      const found = notes.find((n) => n.id === openId);
      if (found) openEdit(found);
    }
  }, [searchParams, notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (onlyFavourites && !n.is_favourite) return false;
        if (categoryFilter !== "all" && n.category !== categoryFilter) return false;
        if (q) {
          const hay = `${n.title} ${n.content} ${n.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return b.updated_at.localeCompare(a.updated_at);
      });
  }, [notes, searchQuery, categoryFilter, onlyFavourites]);

  function openNew() {
    setEditing(null);
    setTitle("");
    setContent("");
    setCategory("General");
    setCustomCategory("");
    setIsPinned(false);
    setIsFavourite(false);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const chosenCategory = customCategory.trim() || category;
    try {
      const url = editing ? `/api/notes/${editing.id}` : "/api/notes";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          category: chosenCategory,
          is_pinned: isPinned,
          is_favourite: isFavourite,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to save note");

      if (editing) {
        setNotes((prev) =>
          prev.map((n) => (n.id === editing.id ? body.note : n))
        );
        toast.success("Note updated");
      } else {
        setNotes((prev) => [body.note, ...prev]);
        toast.success("Note created");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleFlag(note: Note, field: "is_pinned" | "is_favourite") {
    try {
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !note[field] }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Update failed");
      setNotes((prev) => prev.map((n) => (n.id === note.id ? body.note : n)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function handleDelete(note: Note) {
    const confirmed = window.confirm(`Delete note "${note.title}"?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/notes/${note.id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Delete failed");
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      toast.success("Note deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Personal Notes</h1>
          <p className="text-sm text-muted-foreground">
            Your private notebook for important details, checklists, and ideas
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          New Note
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search note titles, content, or categories..."
              className="pl-9"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="sm:w-52">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {allCategories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant={onlyFavourites ? "default" : "outline"}
            onClick={() => setOnlyFavourites((prev) => !prev)}
          >
            <Star
              className={`h-4 w-4 ${onlyFavourites ? "fill-current" : ""}`}
            />
            Favourites
          </Button>
        </CardContent>
      </Card>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <StickyNote className="mx-auto h-9 w-9 text-muted-foreground/40" />
            <p className="font-medium">No notes found</p>
            <p className="text-sm text-muted-foreground">
              Click &ldquo;New Note&rdquo; to save personal information cleanly.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotes.map((note) => (
            <Card
              key={note.id}
              className={`flex flex-col justify-between transition-all hover:shadow-md ${
                note.is_pinned ? "border-primary/40 bg-primary/[0.02]" : ""
              }`}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {note.is_pinned && (
                        <Pin className="h-3.5 w-3.5 text-primary shrink-0 fill-current" />
                      )}
                      <CardTitle className="text-base truncate">
                        {note.title}
                      </CardTitle>
                    </div>
                    <Badge variant="secondary">{note.category}</Badge>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => toggleFlag(note, "is_pinned")}
                      title={note.is_pinned ? "Unpin note" : "Pin note"}
                    >
                      <Pin
                        className={`h-4 w-4 ${
                          note.is_pinned
                            ? "text-primary fill-current"
                            : "text-muted-foreground"
                        }`}
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => toggleFlag(note, "is_favourite")}
                      title={
                        note.is_favourite
                          ? "Remove from favourites"
                          : "Mark favourite"
                      }
                    >
                      <Star
                        className={`h-4 w-4 ${
                          note.is_favourite
                            ? "text-amber-400 fill-amber-400"
                            : "text-muted-foreground"
                        }`}
                      />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-4">
                <p
                  onClick={() => openEdit(note)}
                  className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-5 cursor-pointer"
                >
                  {note.content || "No content"}
                </p>

                <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                  <span>
                    Updated {formatDate(note.updated_at, settings.date_format)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => openEdit(note)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => handleDelete(note)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Note Editor Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Note" : "Create Note"}</DialogTitle>
            <DialogDescription>
              Keep personal notes, important reference info, or checklists organized.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="note-title">Title</Label>
              <Input
                id="note-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title..."
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {allCategories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="note-custom-cat">
                  Or Create New Category (Optional)
                </Label>
                <Input
                  id="note-custom-cat"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g., Travel Plans"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="note-content">Note Content</Label>
              <Textarea
                id="note-content"
                rows={9}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your note here..."
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                size="sm"
                variant={isPinned ? "default" : "outline"}
                onClick={() => setIsPinned((p) => !p)}
              >
                <Pin className="h-3.5 w-3.5" />
                {isPinned ? "Pinned" : "Pin Note"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={isFavourite ? "default" : "outline"}
                onClick={() => setIsFavourite((f) => !f)}
              >
                <Star className="h-3.5 w-3.5" />
                {isFavourite ? "Favourited" : "Mark Favourite"}
              </Button>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : editing ? "Save Changes" : "Save Note"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
