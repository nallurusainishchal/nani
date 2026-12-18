"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/providers/UserContext";
import { calculateAvailableBalance } from "@/lib/finance";
import { buildCsv, formatCurrency, formatDate, getTodayISO } from "@/lib/format";
import type { Expense, Income } from "@/types/database";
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
import { Textarea } from "@/components/ui/textarea";

export function IncomeClient({
  initialIncome,
  initialExpenses,
}: {
  initialIncome: Income[];
  initialExpenses: Pick<Expense, "id" | "amount">[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const { settings, setSettings } = useUser();

  const [incomes, setIncomes] = useState<Income[]>(initialIncome);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Add/Edit Income Dialog
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Income | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [source, setSource] = useState("");
  const [amount, setAmount] = useState("");
  const [incomeDate, setIncomeDate] = useState(getTodayISO());
  const [description, setDescription] = useState("");

  // Opening Balance Dialog
  const [balanceModalOpen, setBalanceModalOpen] = useState(false);
  const [openingInput, setOpeningInput] = useState(
    String(settings.opening_balance ?? 0)
  );
  const [savingOpening, setSavingOpening] = useState(false);

  const summary = useMemo(
    () =>
      calculateAvailableBalance(
        Number(settings.opening_balance ?? 0),
        incomes,
        initialExpenses
      ),
    [settings.opening_balance, incomes, initialExpenses]
  );

  const filteredIncome = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incomes.filter((item) => {
      if (dateFrom && item.income_date < dateFrom) return false;
      if (dateTo && item.income_date > dateTo) return false;
      if (q) {
        const hay = `${item.source} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [incomes, searchQuery, dateFrom, dateTo]);

  function openAdd() {
    setEditing(null);
    setSource("");
    setAmount("");
    setIncomeDate(getTodayISO());
    setDescription("");
    setModalOpen(true);
  }

  function openEdit(item: Income) {
    setEditing(item);
    setSource(item.source);
    setAmount(String(item.amount));
    setIncomeDate(item.income_date);
    setDescription(item.description || "");
    setModalOpen(true);
  }

  async function handleSaveIncome(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editing ? `/api/income/${editing.id}` : "/api/income";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          amount: Number(amount),
          income_date: incomeDate,
          description,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to save income");

      if (editing) {
        setIncomes((prev) =>
          prev.map((i) => (i.id === editing.id ? body.income : i))
        );
        toast.success("Income updated");
      } else {
        setIncomes((prev) => [body.income, ...prev]);
        toast.success("Income added");
      }
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: Income) {
    const confirmed = window.confirm(
      `Delete income record "${item.source}"? Your available balance will adjust automatically.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/income/${item.id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Delete failed");
      setIncomes((prev) => prev.filter((i) => i.id !== item.id));
      toast.success("Income deleted");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function handleSaveOpeningBalance(e: React.FormEvent) {
    e.preventDefault();
    setSavingOpening(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opening_balance: Number(openingInput) }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to update balance");
      setSettings(body.settings);
      setBalanceModalOpen(false);
      toast.success("Opening balance updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingOpening(false);
    }
  }

  function handleExportCsv() {
    const csv = buildCsv(
      ["Date", "Source", "Amount", "Description"],
      filteredIncome.map((i) => [
        i.income_date,
        i.source,
        i.amount,
        i.description,
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `my-life-income-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Income & Available Balance
          </h1>
          <p className="text-sm text-muted-foreground">
            Available Balance = Opening Balance + Total Income − Total Expenses
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setOpeningInput(String(settings.opening_balance ?? 0));
              setBalanceModalOpen(true);
            }}
          >
            <Wallet className="h-4 w-4" />
            Set Opening Balance
          </Button>
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add Income
          </Button>
        </div>
      </div>

      {/* Balance Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Opening Balance</p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(
                summary.openingBalance,
                settings.currency_symbol,
                settings.currency_code
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">+ Total Income</p>
            <p className="text-xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
              {formatCurrency(
                summary.totalIncome,
                settings.currency_symbol,
                settings.currency_code
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">− Total Expenses</p>
            <p className="text-xl font-bold mt-1 text-rose-600 dark:text-rose-400">
              {formatCurrency(
                summary.totalExpenses,
                settings.currency_symbol,
                settings.currency_code
              )}
            </p>
          </CardContent>
        </Card>
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-primary">
              = Available Balance
            </p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(
                summary.availableBalance,
                settings.currency_symbol,
                settings.currency_code
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Date Filter */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search income source or notes..."
              className="pl-9"
            />
          </div>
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

      {/* Income History */}
      <Card>
        {filteredIncome.length === 0 ? (
          <CardContent className="py-12 text-center space-y-2">
            <TrendingUp className="mx-auto h-9 w-9 text-muted-foreground/40" />
            <p className="font-medium">No income records found</p>
            <p className="text-sm text-muted-foreground">
              Click &ldquo;Add Income&rdquo; to log salary, freelance income, or
              other receipts.
            </p>
          </CardContent>
        ) : (
          <div className="divide-y">
            {filteredIncome.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 ${
                  highlightId === item.id ? "bg-primary/5" : "hover:bg-muted/30"
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-sm">{item.source}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatDate(item.income_date, settings.date_format)}</span>
                    {item.description && (
                      <span className="truncate max-w-md">{item.description}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                    +
                    {formatCurrency(
                      Number(item.amount),
                      settings.currency_symbol,
                      settings.currency_code
                    )}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(item)}
                      aria-label="Edit income"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => handleDelete(item)}
                      aria-label="Delete income"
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

      {/* Add/Edit Income Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Income" : "Add Income"}</DialogTitle>
            <DialogDescription>
              Enter your income source, amount, and date received.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveIncome} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="inc-src">Income Source</Label>
              <Input
                id="inc-src"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g., Salary, Dividend, Freelance"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="inc-amt">
                  Amount ({settings.currency_symbol})
                </Label>
                <Input
                  id="inc-amt"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inc-date">Date</Label>
                <Input
                  id="inc-date"
                  type="date"
                  value={incomeDate}
                  onChange={(e) => setIncomeDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="inc-desc">Description (Optional)</Label>
              <Textarea
                id="inc-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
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
                {submitting ? "Saving..." : editing ? "Save Changes" : "Add Income"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Opening Balance Dialog */}
      <Dialog open={balanceModalOpen} onOpenChange={setBalanceModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Opening Balance</DialogTitle>
            <DialogDescription>
              Set your starting account balance before recorded income and expenses.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveOpeningBalance} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="opening-bal-input">
                Opening Balance ({settings.currency_symbol})
              </Label>
              <Input
                id="opening-bal-input"
                type="number"
                step="0.01"
                value={openingInput}
                onChange={(e) => setOpeningInput(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBalanceModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingOpening}>
                {savingOpening ? "Updating..." : "Save Balance"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
