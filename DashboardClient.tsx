"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calendar,
  FileText,
  FolderOpen,
  Plus,
  Receipt,
  StickyNote,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/providers/UserContext";
import {
  BILL_CATEGORIES,
  DEFAULT_NOTE_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
} from "@/lib/constants";
import {
  formatCurrency,
  formatDate,
  formatFileSize,
  formatTime12h,
  getTodayISO,
} from "@/lib/format";
import { getBillUrgency } from "@/lib/finance";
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
import type { Bill, DocumentRecord, Folder, Reminder } from "@/types/database";

export interface DashboardData {
  totalDocuments: number;
  todayExpenses: number;
  monthExpenses: number;
  totalIncome: number;
  availableBalance: number;
  openingBalance: number;
  upcomingBills: Pick<Bill, "id" | "name" | "category" | "amount" | "due_date" | "status">[];
  upcomingReminders: Pick<
    Reminder,
    "id" | "title" | "remind_date" | "remind_time" | "category" | "is_completed"
  >[];
  recentDocuments: Pick<
    DocumentRecord,
    "id" | "name" | "file_type" | "file_size" | "created_at"
  >[];
  recentTransactions: {
    id: string;
    type: "expense" | "income";
    title: string;
    category: string;
    amount: number;
    date: string;
  }[];
  folders: Pick<Folder, "id" | "name">[];
}

type QuickModal =
  | "upload"
  | "expense"
  | "income"
  | "bill"
  | "note"
  | "reminder"
  | null;

export function DashboardClient({ initialData }: { initialData: DashboardData }) {
  const router = useRouter();
  const { profile, settings } = useUser();
  const [activeModal, setActiveModal] = useState<QuickModal>(null);
  const [submitting, setSubmitting] = useState(false);

  // Quick Upload state
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadFolderId, setUploadFolderId] = useState<string>(
    initialData.folders[0]?.id || "root"
  );

  // Quick Expense state
  const [expName, setExpName] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(getTodayISO());
  const [expCategory, setExpCategory] = useState<string>("Food");
  const [expMethod, setExpMethod] = useState<string>("UPI");
  const [expDesc, setExpDesc] = useState("");

  // Quick Income state
  const [incSource, setIncSource] = useState("");
  const [incAmount, setIncAmount] = useState("");
  const [incDate, setIncDate] = useState(getTodayISO());
  const [incDesc, setIncDesc] = useState("");

  // Quick Bill state
  const [billName, setBillName] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billDue, setBillDue] = useState(getTodayISO());
  const [billCategory, setBillCategory] = useState<string>("Electricity");
  const [billDesc, setBillDesc] = useState("");

  // Quick Note state
  const [noteTitle, setNoteTitle] = useState("");
  const [noteCategory, setNoteCategory] = useState<string>("General");
  const [noteContent, setNoteContent] = useState("");

  // Quick Reminder state
  const [remTitle, setRemTitle] = useState("");
  const [remDate, setRemDate] = useState(getTodayISO());
  const [remTime, setRemTime] = useState("09:00");
  const [remCategory, setRemCategory] = useState<string>("personal");
  const [remDesc, setRemDesc] = useState("");

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dayName = now.toLocaleDateString("en-US", { weekday: "long" });
  const formattedToday = formatDate(now, settings.date_format);

  async function handleQuickUpload(e: React.FormEvent) {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      toast.error("Please select at least one file to upload.");
      return;
    }
    setSubmitting(true);
    try {
      for (const file of uploadFiles) {
        const fd = new FormData();
        fd.append("file", file);
        if (uploadFolderId && uploadFolderId !== "root") {
          fd.append("folder_id", uploadFolderId);
        }
        const res = await fetch("/api/documents", { method: "POST", body: fd });
        const body = await res.json();
        if (!res.ok) {
          throw new Error(body.error || `Failed to upload ${file.name}`);
        }
      }
      toast.success(
        `${uploadFiles.length} document${uploadFiles.length > 1 ? "s" : ""} uploaded`
      );
      setUploadFiles([]);
      setActiveModal(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickExpense(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: expName,
          amount: Number(expAmount),
          expense_date: expDate,
          category: expCategory,
          payment_method: expMethod,
          description: expDesc,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to add expense");
      toast.success("Expense added");
      setExpName("");
      setExpAmount("");
      setExpDesc("");
      setActiveModal(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add expense");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickIncome(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/income", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: incSource,
          amount: Number(incAmount),
          income_date: incDate,
          description: incDesc,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to add income");
      toast.success("Income recorded");
      setIncSource("");
      setIncAmount("");
      setIncDesc("");
      setActiveModal(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add income");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickBill(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: billName,
          amount: Number(billAmount),
          due_date: billDue,
          category: billCategory,
          description: billDesc,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to add bill");
      toast.success("Bill added");
      setBillName("");
      setBillAmount("");
      setBillDesc("");
      setActiveModal(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add bill");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickNote(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: noteTitle,
          category: noteCategory,
          content: noteContent,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to create note");
      toast.success("Note saved");
      setNoteTitle("");
      setNoteContent("");
      setActiveModal(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create note");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickReminder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: remTitle,
          remind_date: remDate,
          remind_time: remTime,
          category: remCategory,
          description: remDesc,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to add reminder");
      toast.success("Reminder scheduled");
      setRemTitle("");
      setRemDesc("");
      setActiveModal(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add reminder");
    } finally {
      setSubmitting(false);
    }
  }

  const summaryCards = [
    {
      label: "Available Balance",
      value: formatCurrency(
        initialData.availableBalance,
        settings.currency_symbol,
        settings.currency_code
      ),
      icon: Wallet,
      iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      href: "/income",
    },
    {
      label: "Total Stored Documents",
      value: String(initialData.totalDocuments),
      icon: FolderOpen,
      iconBg: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
      href: "/documents",
    },
    {
      label: "Today's Expenses",
      value: formatCurrency(
        initialData.todayExpenses,
        settings.currency_symbol,
        settings.currency_code
      ),
      icon: TrendingDown,
      iconBg: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
      href: "/expenses?period=today",
    },
    {
      label: "This Month's Expenses",
      value: formatCurrency(
        initialData.monthExpenses,
        settings.currency_symbol,
        settings.currency_code
      ),
      icon: Receipt,
      iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      href: "/expenses?period=month",
    },
    {
      label: "Total Income",
      value: formatCurrency(
        initialData.totalIncome,
        settings.currency_symbol,
        settings.currency_code
      ),
      icon: TrendingUp,
      iconBg: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
      href: "/income",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border bg-card p-6 shadow-sm">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {greeting}, {profile.full_name || "Friend"}
          </h1>
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <span>
              {dayName}, {formattedToday}
            </span>
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setActiveModal("upload")}>
            <Upload className="h-4 w-4" />
            Upload Document
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveModal("expense")}
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveModal("income")}
          >
            <TrendingUp className="h-4 w-4" />
            Add Income
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveModal("bill")}
          >
            <Receipt className="h-4 w-4" />
            Add Bill
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveModal("note")}
          >
            <StickyNote className="h-4 w-4" />
            Create Note
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveModal("reminder")}
          >
            <Bell className="h-4 w-4" />
            Add Reminder
          </Button>
        </div>
      </div>

      {/* Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href} className="group">
              <Card className="h-full transition-all duration-150 hover:border-primary/40 hover:shadow-md">
                <CardContent className="p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">
                      {card.label}
                    </p>
                    <p className="text-xl font-bold tracking-tight truncate">
                      {card.value}
                    </p>
                  </div>
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main 4-panel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recently Uploaded Documents */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Recently Uploaded Documents
            </CardTitle>
            <Link
              href="/documents"
              className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
            >
              Open Drive <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {initialData.recentDocuments.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No documents uploaded yet. Click &ldquo;Upload Document&rdquo; to store your first file.
              </div>
            ) : (
              <div className="divide-y">
                {initialData.recentDocuments.map((doc) => (
                  <Link
                    key={doc.id}
                    href={`/documents?preview=${doc.id}`}
                    className="flex items-center justify-between py-3 hover:bg-muted/40 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-medium truncate">{doc.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {doc.file_type.toUpperCase()} • {formatFileSize(doc.file_size)}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {formatDate(doc.created_at, settings.date_format)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-primary" />
              Recent Transactions
            </CardTitle>
            <Link
              href="/expenses"
              className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {initialData.recentTransactions.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No expenses or income recorded yet.
              </div>
            ) : (
              <div className="divide-y">
                {initialData.recentTransactions.map((tx) => (
                  <div
                    key={`${tx.type}-${tx.id}`}
                    className="flex items-center justify-between py-3 gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          tx.type === "income"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {tx.type === "income" ? (
                          <ArrowUpRight className="h-4 w-4" />
                        ) : (
                          <ArrowDownRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{tx.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {tx.category} • {formatDate(tx.date, settings.date_format)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-semibold shrink-0 ${
                        tx.type === "income"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-foreground"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatCurrency(
                        tx.amount,
                        settings.currency_symbol,
                        settings.currency_code
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Bills */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" />
              Upcoming Bills
            </CardTitle>
            <Link
              href="/bills"
              className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
            >
              Manage bills <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {initialData.upcomingBills.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No unpaid bills right now.
              </div>
            ) : (
              <div className="divide-y">
                {initialData.upcomingBills.map((bill) => {
                  const urgency = getBillUrgency(bill);
                  return (
                    <Link
                      key={bill.id}
                      href={`/bills?highlight=${bill.id}`}
                      className="flex items-center justify-between py-3 hover:bg-muted/40 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">
                            {bill.name}
                          </p>
                          {urgency === "overdue" && (
                            <Badge variant="destructive">Overdue</Badge>
                          )}
                          {urgency === "due_soon" && (
                            <Badge variant="warning">Due Soon</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {bill.category} • Due{" "}
                          {formatDate(bill.due_date, settings.date_format)}
                        </p>
                      </div>
                      <span className="text-sm font-semibold shrink-0">
                        {formatCurrency(
                          Number(bill.amount),
                          settings.currency_symbol,
                          settings.currency_code
                        )}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Reminders */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              Upcoming Reminders
            </CardTitle>
            <Link
              href="/reminders"
              className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {initialData.upcomingReminders.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No pending reminders scheduled.
              </div>
            ) : (
              <div className="divide-y">
                {initialData.upcomingReminders.map((rem) => (
                  <Link
                    key={rem.id}
                    href={`/reminders?highlight=${rem.id}`}
                    className="flex items-center justify-between py-3 hover:bg-muted/40 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-medium truncate">{rem.title}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {rem.category.replace("_", " ")}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-medium">
                        {formatDate(rem.remind_date, settings.date_format)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatTime12h(rem.remind_time)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Upload Document Modal */}
      <Dialog
        open={activeModal === "upload"}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
            <DialogDescription>
              Upload one or more personal files securely to your private Drive.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickUpload} className="space-y-4">
            <div className="space-y-2">
              <Label>Destination Folder</Label>
              <Select value={uploadFolderId} onValueChange={setUploadFolderId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose folder" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="root">Root (All Documents)</SelectItem>
                  {initialData.folders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="quick-upload-files">Files (max 25 MB each)</Label>
              <Input
                id="quick-upload-files"
                type="file"
                multiple
                onChange={(e) =>
                  setUploadFiles(Array.from(e.target.files ?? []))
                }
              />
              {uploadFiles.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {uploadFiles.length} file{uploadFiles.length > 1 ? "s" : ""}{" "}
                  selected
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveModal(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Uploading..." : "Upload"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Add Expense Modal */}
      <Dialog
        open={activeModal === "expense"}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Expense</DialogTitle>
            <DialogDescription>
              Record a personal expense. Your balance updates automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickExpense} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="q-exp-name">Expense Name</Label>
              <Input
                id="q-exp-name"
                value={expName}
                onChange={(e) => setExpName(e.target.value)}
                placeholder="e.g., Groceries, Metro Ticket"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="q-exp-amt">
                  Amount ({settings.currency_symbol})
                </Label>
                <Input
                  id="q-exp-amt"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="q-exp-date">Date</Label>
                <Input
                  id="q-exp-date"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={expCategory} onValueChange={setExpCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={expMethod} onValueChange={setExpMethod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-exp-desc">Description (Optional)</Label>
              <Textarea
                id="q-exp-desc"
                rows={2}
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Optional note..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveModal(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save Expense"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Add Income Modal */}
      <Dialog
        open={activeModal === "income"}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Income</DialogTitle>
            <DialogDescription>
              Log salary, freelance earnings, refunds, or other personal income.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickIncome} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="q-inc-src">Income Source</Label>
              <Input
                id="q-inc-src"
                value={incSource}
                onChange={(e) => setIncSource(e.target.value)}
                placeholder="e.g., Monthly Salary, Freelance Project"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="q-inc-amt">
                  Amount ({settings.currency_symbol})
                </Label>
                <Input
                  id="q-inc-amt"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={incAmount}
                  onChange={(e) => setIncAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="q-inc-date">Date</Label>
                <Input
                  id="q-inc-date"
                  type="date"
                  value={incDate}
                  onChange={(e) => setIncDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-inc-desc">Description (Optional)</Label>
              <Textarea
                id="q-inc-desc"
                rows={2}
                value={incDesc}
                onChange={(e) => setIncDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveModal(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save Income"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Add Bill Modal */}
      <Dialog
        open={activeModal === "bill"}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Personal Bill</DialogTitle>
            <DialogDescription>
              Schedule an upcoming bill so you never miss a due date.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickBill} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="q-bill-name">Bill Name</Label>
              <Input
                id="q-bill-name"
                value={billName}
                onChange={(e) => setBillName(e.target.value)}
                placeholder="e.g., Home Electricity Bill"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="q-bill-amt">
                  Amount ({settings.currency_symbol})
                </Label>
                <Input
                  id="q-bill-amt"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="q-bill-due">Due Date</Label>
                <Input
                  id="q-bill-due"
                  type="date"
                  value={billDue}
                  onChange={(e) => setBillDue(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={billCategory} onValueChange={setBillCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BILL_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-bill-desc">Description (Optional)</Label>
              <Textarea
                id="q-bill-desc"
                rows={2}
                value={billDesc}
                onChange={(e) => setBillDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveModal(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Add Bill"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Create Note Modal */}
      <Dialog
        open={activeModal === "note"}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Note</DialogTitle>
            <DialogDescription>
              Save personal information, checklists, or important details.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickNote} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="q-note-title">Note Title</Label>
              <Input
                id="q-note-title"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g., Passport Renewal Checklist"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={noteCategory} onValueChange={setNoteCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DEFAULT_NOTE_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-note-body">Details</Label>
              <Textarea
                id="q-note-body"
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write your note..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveModal(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save Note"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Add Reminder Modal */}
      <Dialog
        open={activeModal === "reminder"}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Reminder</DialogTitle>
            <DialogDescription>
              Never forget an important date, renewal, or personal task.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickReminder} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="q-rem-title">Reminder Title</Label>
              <Input
                id="q-rem-title"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="e.g., Renew Health Insurance"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="q-rem-date">Date</Label>
                <Input
                  id="q-rem-date"
                  type="date"
                  value={remDate}
                  onChange={(e) => setRemDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="q-rem-time">Time</Label>
                <Input
                  id="q-rem-time"
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={remCategory} onValueChange={setRemCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="personal">Personal Activity</SelectItem>
                  <SelectItem value="important_date">Important Date</SelectItem>
                  <SelectItem value="bill_payment">Bill Payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-rem-desc">Description (Optional)</Label>
              <Textarea
                id="q-rem-desc"
                rows={2}
                value={remDesc}
                onChange={(e) => setRemDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveModal(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Add Reminder"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
