"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  Repeat,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/providers/UserContext";
import { BILL_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { getBillUrgency } from "@/lib/finance";
import { buildCsv, formatCurrency, formatDate, getTodayISO } from "@/lib/format";
import { validateUploadFile } from "@/lib/validations";
import type { Bill, BillPayment, BillRecurrence } from "@/types/database";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export function BillsClient({
  initialBills,
  initialPayments,
}: {
  initialBills: Bill[];
  initialPayments: BillPayment[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const { settings } = useUser();

  const [bills, setBills] = useState<Bill[]>(initialBills);
  const [payments, setPayments] = useState<BillPayment[]>(initialPayments);
  const [tab, setTab] = useState<"upcoming" | "paid" | "history">("upcoming");

  // Add/Edit Bill Dialog
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Bill | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Electricity");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [description, setDescription] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] =
    useState<BillRecurrence>("monthly");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  // Mark Paid Dialog
  const [payBill, setPayBill] = useState<Bill | null>(null);
  const [paidDate, setPaidDate] = useState(getTodayISO());
  const [payMethod, setPayMethod] = useState<string>("UPI");
  const [payNotes, setPayNotes] = useState("");
  const [createNextRecurring, setCreateNextRecurring] = useState(true);
  const [paying, setPaying] = useState(false);

  const upcomingBills = useMemo(
    () => bills.filter((b) => b.status === "unpaid"),
    [bills]
  );
  const paidBills = useMemo(
    () => bills.filter((b) => b.status === "paid"),
    [bills]
  );
  const overdueBills = useMemo(
    () => upcomingBills.filter((b) => getBillUrgency(b) === "overdue"),
    [upcomingBills]
  );

  const unpaidTotal = useMemo(
    () => upcomingBills.reduce((s, b) => s + Number(b.amount || 0), 0),
    [upcomingBills]
  );

  function openAddModal() {
    setEditing(null);
    setName("");
    setCategory("Electricity");
    setAmount("");
    setDueDate(getTodayISO());
    setDescription("");
    setIsRecurring(false);
    setRecurrenceInterval("monthly");
    setReceiptFile(null);
    setModalOpen(true);
  }

  function openEditModal(bill: Bill) {
    setEditing(bill);
    setName(bill.name);
    setCategory(bill.category);
    setAmount(String(bill.amount));
    setDueDate(bill.due_date);
    setDescription(bill.description || "");
    setIsRecurring(bill.is_recurring);
    setRecurrenceInterval(
      bill.recurrence_interval === "none" ? "monthly" : bill.recurrence_interval
    );
    setReceiptFile(null);
    setModalOpen(true);
  }

  async function refreshBills() {
    const res = await fetch("/api/bills");
    if (res.ok) {
      const body = await res.json();
      setBills(body.bills ?? []);
      setPayments(body.payments ?? []);
    }
  }

  async function handleSaveBill(e: React.FormEvent) {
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
        fd.append("kind", "bill");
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
        category,
        amount: Number(amount),
        due_date: dueDate,
        description,
        is_recurring: isRecurring,
        recurrence_interval: isRecurring ? recurrenceInterval : "none",
        ...receiptData,
      };

      const url = editing ? `/api/bills/${editing.id}` : "/api/bills";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to save bill");

      await refreshBills();
      setModalOpen(false);
      toast.success(editing ? "Bill updated" : "Bill added");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save bill");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkPaidSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!payBill) return;
    setPaying(true);
    try {
      const res = await fetch(`/api/bills/${payBill.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_paid",
          paid_date: paidDate,
          payment_method: payMethod,
          notes: payNotes,
          create_next_recurring: createNextRecurring,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to mark bill paid");

      await refreshBills();
      setPayBill(null);
      toast.success(
        "Bill marked as paid & recorded once in Expenses (balance updated)"
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setPaying(false);
    }
  }

  async function handleMarkUnpaid(bill: Bill) {
    const confirmed = window.confirm(
      `Mark "${bill.name}" as unpaid? Its linked payment and expense entry will be reversed.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/bills/${bill.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_unpaid" }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to mark unpaid");
      await refreshBills();
      toast.success("Bill marked as unpaid");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  async function handleDeleteBill(bill: Bill) {
    const confirmed = window.confirm(`Delete bill "${bill.name}"?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/bills/${bill.id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Delete failed");
      await refreshBills();
      toast.success("Bill deleted");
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
      ["Bill Name", "Category", "Amount", "Due Date", "Status", "Recurring"],
      bills.map((b) => [
        b.name,
        b.category,
        b.amount,
        b.due_date,
        b.status,
        b.is_recurring ? b.recurrence_interval : "no",
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `my-life-bills-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Personal Bills & Payments
          </h1>
          <p className="text-sm text-muted-foreground">
            Track upcoming, overdue, and recurring bills with unified expense linking
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export Bills CSV
          </Button>
          <Button onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Add Bill
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Overdue Bills</p>
            <p className="text-xl font-bold mt-1 text-rose-600 dark:text-rose-400">
              {overdueBills.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">
              Upcoming Unpaid ({upcomingBills.length})
            </p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(
                unpaidTotal,
                settings.currency_symbol,
                settings.currency_code
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Completed Payments</p>
            <p className="text-xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
              {payments.length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "upcoming" | "paid" | "history")}
      >
        <TabsList>
          <TabsTrigger value="upcoming">
            Upcoming & Overdue ({upcomingBills.length})
          </TabsTrigger>
          <TabsTrigger value="paid">Paid Bills ({paidBills.length})</TabsTrigger>
          <TabsTrigger value="history">
            Payment History ({payments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming">
          <Card>
            {upcomingBills.length === 0 ? (
              <CardContent className="py-12 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500/60" />
                <p className="font-medium">No upcoming unpaid bills</p>
                <p className="text-sm text-muted-foreground">
                  Add a bill to keep track of due dates and recurring payments.
                </p>
              </CardContent>
            ) : (
              <div className="divide-y">
                {upcomingBills.map((bill) => {
                  const urgency = getBillUrgency(bill);
                  return (
                    <div
                      key={bill.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 ${
                        highlightId === bill.id ? "bg-primary/5" : ""
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm">
                            {bill.name}
                          </span>
                          <Badge variant="secondary">{bill.category}</Badge>
                          {urgency === "overdue" && (
                            <Badge variant="destructive">Overdue</Badge>
                          )}
                          {urgency === "due_soon" && (
                            <Badge variant="warning">Due Soon</Badge>
                          )}
                          {bill.is_recurring && (
                            <Badge variant="outline" className="gap-1">
                              <Repeat className="h-3 w-3" />
                              {bill.recurrence_interval}
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Due {formatDate(bill.due_date, settings.date_format)}
                          </span>
                          {bill.description && (
                            <span className="truncate max-w-md">
                              {bill.description}
                            </span>
                          )}
                          {bill.receipt_path && (
                            <button
                              type="button"
                              onClick={() => handleOpenReceipt(bill.receipt_path!)}
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              <Paperclip className="h-3 w-3" />
                              {bill.receipt_name || "Receipt"}
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <span className="text-base font-bold mr-2">
                          {formatCurrency(
                            Number(bill.amount),
                            settings.currency_symbol,
                            settings.currency_code
                          )}
                        </span>
                        <Button
                          size="sm"
                          onClick={() => {
                            setPayBill(bill);
                            setPaidDate(getTodayISO());
                            setPayMethod("UPI");
                            setPayNotes("");
                            setCreateNextRecurring(bill.is_recurring);
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Mark Paid
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(bill)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => handleDeleteBill(bill)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="paid">
          <Card>
            {paidBills.length === 0 ? (
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No paid bills yet.
              </CardContent>
            ) : (
              <div className="divide-y">
                {paidBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{bill.name}</span>
                        <Badge variant="success">Paid</Badge>
                        <Badge variant="secondary">{bill.category}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Due date was {formatDate(bill.due_date, settings.date_format)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold mr-2">
                        {formatCurrency(
                          Number(bill.amount),
                          settings.currency_symbol,
                          settings.currency_code
                        )}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleMarkUnpaid(bill)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Mark Unpaid
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        onClick={() => handleDeleteBill(bill)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            {payments.length === 0 ? (
              <CardContent className="py-12 text-center space-y-2">
                <Receipt className="mx-auto h-9 w-9 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  No bill payments recorded yet.
                </p>
              </CardContent>
            ) : (
              <div className="divide-y">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="font-semibold text-sm">
                        {p.bill?.name || "Bill Payment"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Paid {formatDate(p.paid_date, settings.date_format)} •{" "}
                        {p.payment_method}
                        {p.notes ? ` • ${p.notes}` : ""}
                      </p>
                    </div>
                    <span className="font-bold">
                      {formatCurrency(
                        Number(p.amount),
                        settings.currency_symbol,
                        settings.currency_code
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Bill Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Bill" : "Add New Bill"}</DialogTitle>
            <DialogDescription>
              Schedule a personal bill with optional recurring cycle and receipt.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveBill} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bill-name">Bill Name</Label>
              <Input
                id="bill-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Fiber Internet, Electricity"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="bill-amt">
                  Amount ({settings.currency_symbol})
                </Label>
                <Input
                  id="bill-amt"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bill-due">Due Date</Label>
                <Input
                  id="bill-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Bill Category</Label>
              <Select value={category} onValueChange={setCategory}>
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

            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <p className="text-sm font-medium">Recurring Bill</p>
                <p className="text-xs text-muted-foreground">
                  Automatically schedule the next bill cycle when paid
                </p>
              </div>
              <Switch checked={isRecurring} onCheckedChange={setIsRecurring} />
            </div>

            {isRecurring && (
              <div className="space-y-2">
                <Label>Recurrence Interval</Label>
                <Select
                  value={recurrenceInterval}
                  onValueChange={(v) =>
                    setRecurrenceInterval(v as BillRecurrence)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly (Every 3 months)</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="bill-desc">Description (Optional)</Label>
              <Textarea
                id="bill-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bill-receipt">
                Bill / Receipt Attachment (PDF/Image, optional)
              </Label>
              <Input
                id="bill-receipt"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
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
                {submitting ? "Saving..." : editing ? "Save Changes" : "Add Bill"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mark Bill Paid Dialog */}
      <Dialog
        open={Boolean(payBill)}
        onOpenChange={(open) => !open && setPayBill(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Bill as Paid</DialogTitle>
            <DialogDescription>
              Paying &ldquo;{payBill?.name}&rdquo; (
              {payBill
                ? formatCurrency(
                    Number(payBill.amount),
                    settings.currency_symbol,
                    settings.currency_code
                  )
                : ""}
              ) records a payment and creates one linked expense so your balance
              stays accurate without double-counting.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleMarkPaidSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="pay-date">Paid Date</Label>
                <Input
                  id="pay-date"
                  type="date"
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={payMethod} onValueChange={setPayMethod}>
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

            {payBill?.is_recurring && (
              <div className="flex items-center justify-between rounded-xl border p-3">
                <div>
                  <p className="text-sm font-medium">
                    Create next {payBill.recurrence_interval} bill
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Automatically adds the next due date cycle
                  </p>
                </div>
                <Switch
                  checked={createNextRecurring}
                  onCheckedChange={setCreateNextRecurring}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="pay-notes">Payment Notes (Optional)</Label>
              <Textarea
                id="pay-notes"
                rows={2}
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Transaction reference or note..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPayBill(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={paying}>
                {paying ? "Recording..." : "Confirm Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
