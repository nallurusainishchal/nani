"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Download,
  ExternalLink,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingDown,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/providers/UserContext";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { calculateExpenseTotals } from "@/lib/finance";
import {
  buildCsv,
  formatCurrency,
  formatDate,
  getStartOfMonthISO,
  getStartOfWeekISO,
  getStartOfYearISO,
  getTodayISO,
  getYesterdayISO,
} from "@/lib/format";
import { validateUploadFile } from "@/lib/validations";
import type { Expense } from "@/types/database";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type PeriodFilter = "all" | "today" | "yesterday" | "week" | "month" | "year";

export function ExpensesClient({ initialExpenses }: { initialExpenses: Expense[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { settings } = useUser();

  const initialPeriod = (searchParams.get("period") as PeriodFilter) || "all";
  const highlightId = searchParams.get("highlight");

  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [period, setPeriod] = useState<PeriodFilter>(initialPeriod);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(getTodayISO());
  const [category, setCategory] = useState<string>("Food");
  const [paymentMethod, setPaymentMethod] = useState<string>("UPI");
  const [description, setDescription] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const totals = useMemo(() => calculateExpenseTotals(expenses), [expenses]);

  const filteredExpenses = useMemo(() => {
    const today = getTodayISO();
    const yesterday = getYesterdayISO();
    const weekStart = getStartOfWeekISO();
    const monthStart = getStartOfMonthISO();
    const yearStart = getStartOfYearISO();
    const q = searchQuery.trim().toLowerCase();

    return expenses.filter((exp) => {
      if (period === "today" && exp.expense_date !== today) return false;
      if (period === "yesterday" && exp.expense_date !== yesterday) return false;
      if (period === "week" && (exp.expense_date < weekStart || exp.expense_date > today))
        return false;
      if (period === "month" && (exp.expense_date < monthStart || exp.expense_date > today))
        return false;
      if (period === "year" && (exp.expense_date < yearStart || exp.expense_date > today))
        return false;

      if (categoryFilter !== "all" && exp.category !== categoryFilter) return false;
      if (dateFrom && exp.expense_date < dateFrom) return false;
      if (dateTo && exp.expense_date > dateTo) return false;

      if (q) {
        const hay = `${exp.name} ${exp.category} ${exp.payment_method} ${exp.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [expenses, period, categoryFilter, dateFrom, dateTo, searchQuery]);

  const filteredSum = useMemo(
    () => filteredExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [filteredExpenses]
  );

  function openAddModal() {
    setEditing(null);
    setName("");
    setAmount("");
    setExpenseDate(getTodayISO());
    setCategory("Food");
    setPaymentMethod("UPI");
    setDescription("");
    setReceiptFile(null);
    setModalOpen(true);
  }

  function openEditModal(exp: Expense) {
    setEditing(exp);
    setName(exp.name);
    setAmount(String(exp.amount));
    setExpenseDate(exp.expense_date);
    setCategory(exp.category);
    setPaymentMethod(exp.payment_method);
    setDescription(exp.description || "");
    setReceiptFile(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      let receiptData: {
        receipt_path?: string | null;
        receipt_name?: string | null;
        receipt_mime_type?: string | null;
      } = {};

      if (receiptFile) {
        const check = validateUploadFile(
          { name: receiptFile.name, type: receiptFile.type, size: receiptFile.size },
          "receipt"
        );
        if (!check.valid) {
          toast.error(check.error);
          setSubmitting(false);
          return;
        }
        const fd = new FormData();
        fd.append("file", receiptFile);
        fd.append("kind", "expense");
        const upRes = await fetch("/api/storage/receipts", {
          method: "POST",
          body: fd,
        });
        const upBody = await upRes.json();
        if (!upRes.ok) throw new Error(upBody.error || "Receipt upload failed");
        receiptData = upBody;
      }

      const payload = {
        name,
        amount: Number(amount),
        expense_date: expenseDate,
        category,
        payment_method: paymentMethod,
        description,
        ...receiptData,
      };

      const url = editing ? `/api/expenses/${editing.id}` : "/api/expenses";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to save expense");

      if (editing) {
        setExpenses((prev) =>
          prev.map((item) => (item.id === editing.id ? body.expense : item))
        );
        toast.success("Expense updated");
      } else {
        setExpenses((prev) => [body.expense, ...prev]);
        toast.success("Expense added");
      }

      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(exp: Expense) {
    const confirmed = window.confirm(
      `Delete expense "${exp.name}"? This will update your available balance.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/expenses/${exp.id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Delete failed");
      setExpenses((prev) => prev.filter((item) => item.id !== exp.id));
      toast.success("Expense deleted");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function handleOpenReceipt(path: string) {
    try {
      const res = await fetch(
        `/api/storage/receipts?path=${encodeURIComponent(path)}`
      );
      const body = await res.json();
      if (!res.ok || !body.signedUrl) {
        throw new Error(body.error || "Could not open receipt");
      }
      window.open(body.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to view receipt");
    }
  }

  function handleExportCsv() {
    const csv = buildCsv(
      ["Date", "Name", "Category", "Payment Method", "Amount", "Description"],
      filteredExpenses.map((e) => [
        e.expense_date,
        e.name,
        e.category,
        e.payment_method,
        e.amount,
        e.description,
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `my-life-expenses-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daily Expense Tracker</h1>
          <p className="text-sm text-muted-foreground">
            Track daily spending, attach receipts, and monitor monthly totals
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Add Expense
          </Button>
        </div>
      </div>

      {/* Summary Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Today&apos;s Expenses</p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(totals.todayTotal, settings.currency_symbol, settings.currency_code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">This Month&apos;s Expenses</p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(totals.monthTotal, settings.currency_symbol, settings.currency_code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Filtered Total ({filteredExpenses.length})</p>
            <p className="text-xl font-bold mt-1 text-primary">
              {formatCurrency(filteredSum, settings.currency_symbol, settings.currency_code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Complete History Total</p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(totals.allTimeTotal, settings.currency_symbol, settings.currency_code)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Period Tabs & Filters */}
      <div className="space-y-3">
        <Tabs value={period} onValueChange={(v) => setPeriod(v as PeriodFilter)}>
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="all">All History</TabsTrigger>
            <TabsTrigger value="today">Today</TabsTrigger>
            <TabsTrigger value="yesterday">Yesterday</TabsTrigger>
            <TabsTrigger value="week">Weekly</TabsTrigger>
            <TabsTrigger value="month">Monthly</TabsTrigger>
            <TabsTrigger value="year">Yearly</TabsTrigger>
          </TabsList>
        </Tabs>

        <Card>
          <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search expenses..."
                className="pl-9"
              />
            </div>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {EXPENSE_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="From date"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="To date"
            />
          </CardContent>
        </Card>
      </div>

      {/* Expense List */}
      <Card>
        {filteredExpenses.length === 0 ? (
          <CardContent className="py-12 text-center space-y-2">
            <TrendingDown className="mx-auto h-9 w-9 text-muted-foreground/40" />
            <p className="font-medium">No expenses match your filters</p>
            <p className="text-sm text-muted-foreground">
              Add a new expense or adjust the selected period.
            </p>
          </CardContent>
        ) : (
          <div className="divide-y">
            {filteredExpenses.map((exp) => (
              <div
                key={exp.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 transition-colors ${
                  highlightId === exp.id ? "bg-primary/5" : "hover:bg-muted/30"
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{exp.name}</span>
                    <Badge variant="secondary">{exp.category}</Badge>
                    <Badge variant="outline">{exp.payment_method}</Badge>
                    {exp.bill_payment_id && (
                      <Badge variant="default">From Bill Payment</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatDate(exp.expense_date, settings.date_format)}</span>
                    {exp.description && (
                      <span className="truncate max-w-md">{exp.description}</span>
                    )}
                    {exp.receipt_path && (
                      <button
                        type="button"
                        onClick={() => handleOpenReceipt(exp.receipt_path!)}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <Paperclip className="h-3 w-3" />
                        {exp.receipt_name || "View Receipt"}
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-base font-bold text-rose-600 dark:text-rose-400">
                    -
                    {formatCurrency(
                      Number(exp.amount),
                      settings.currency_symbol,
                      settings.currency_code
                    )}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditModal(exp)}
                      aria-label="Edit expense"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => handleDelete(exp)}
                      aria-label="Delete expense"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add / Edit Expense Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Expense" : "Add New Expense"}
            </DialogTitle>
            <DialogDescription>
              Record your expense details and optional receipt attachment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="exp-name">Expense Name</Label>
              <Input
                id="exp-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Supermarket Groceries"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="exp-amt">
                  Amount ({settings.currency_symbol})
                </Label>
                <Input
                  id="exp-amt"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="exp-date">Date</Label>
                <Input
                  id="exp-date"
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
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
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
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
              <Label htmlFor="exp-desc">Description (Optional)</Label>
              <Textarea
                id="exp-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exp-receipt">
                Receipt Attachment (PDF/Image, max 10 MB, optional)
              </Label>
              <Input
                id="exp-receipt"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              />
              {editing?.receipt_name && !receiptFile && (
                <p className="text-xs text-muted-foreground">
                  Current receipt: {editing.receipt_name}
                </p>
              )}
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
                {submitting ? "Saving..." : editing ? "Save Changes" : "Add Expense"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
