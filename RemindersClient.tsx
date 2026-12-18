"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/providers/UserContext";
import { formatDate, formatTime12h, getTodayISO } from "@/lib/format";
import type { Reminder, ReminderCategory, ReminderRecurrence } from "@/types/database";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const CATEGORY_LABELS: Record<ReminderCategory, string> = {
  personal: "Personal Activity",
  important_date: "Important Date",
  bill_payment: "Bill Payment",
};

export function RemindersClient({
  initialReminders,
}: {
  initialReminders: Reminder[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const { settings } = useUser();

  const [reminders, setReminders] = useState<Reminder[]>(initialReminders);
  const [tab, setTab] = useState<"upcoming" | "completed">("upcoming");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [remindDate, setRemindDate] = useState(getTodayISO());
  const [remindTime, setRemindTime] = useState("09:00");
  const [category, setCategory] = useState<ReminderCategory>("personal");
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>("none");

  const today = getTodayISO();

  const upcomingList = useMemo(
    () =>
      reminders.filter(
        (r) =>
          !r.is_completed &&
          (categoryFilter === "all" || r.category === categoryFilter)
      ),
    [reminders, categoryFilter]
  );

  const completedList = useMemo(
    () =>
      reminders.filter(
        (r) =>
          r.is_completed &&
          (categoryFilter === "all" || r.category === categoryFilter)
      ),
    [reminders, categoryFilter]
  );

  function openAdd() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setRemindDate(getTodayISO());
    setRemindTime("09:00");
    setCategory("personal");
    setRecurrence("none");
    setModalOpen(true);
  }

  function openEdit(rem: Reminder) {
    setEditing(rem);
    setTitle(rem.title);
    setDescription(rem.description || "");
    setRemindDate(rem.remind_date);
    setRemindTime(rem.remind_time.slice(0, 5));
    setCategory(rem.category);
    setRecurrence(rem.recurrence_interval);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editing ? `/api/reminders/${editing.id}` : "/api/reminders";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          remind_date: remindDate,
          remind_time: remindTime,
          category,
          recurrence_interval: recurrence,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to save reminder");

      if (editing) {
        setReminders((prev) =>
          prev.map((r) => (r.id === editing.id ? body.reminder : r))
        );
        toast.success("Reminder updated");
      } else {
        setReminders((prev) => [body.reminder, ...prev]);
        toast.success("Reminder added");
      }
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleCompleted(rem: Reminder) {
    try {
      const res = await fetch(`/api/reminders/${rem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_completed: !rem.is_completed }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Update failed");

      setReminders((prev) => {
        const updated = prev.map((r) =>
          r.id === rem.id ? body.reminder : r
        );
        return body.nextReminder ? [body.nextReminder, ...updated] : updated;
      });
      toast.success(
        body.reminder.is_completed
          ? body.nextReminder
            ? "Completed & next recurring reminder scheduled"
            : "Reminder marked completed"
          : "Reminder reopened"
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function handleDelete(rem: Reminder) {
    const confirmed = window.confirm(`Delete reminder "${rem.title}"?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/reminders/${rem.id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Delete failed");
      setReminders((prev) => prev.filter((r) => r.id !== rem.id));
      toast.success("Reminder deleted");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  function renderReminderRow(rem: Reminder) {
    const isOverdue = !rem.is_completed && rem.remind_date < today;
    const isToday = !rem.is_completed && rem.remind_date === today;

    return (
      <div
        key={rem.id}
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 ${
          highlightId === rem.id ? "bg-primary/5" : "hover:bg-muted/30"
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => toggleCompleted(rem)}
            className="mt-0.5 text-muted-foreground hover:text-primary transition-colors shrink-0"
            aria-label={
              rem.is_completed ? "Reopen reminder" : "Mark reminder completed"
            }
          >
            {rem.is_completed ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            ) : (
              <Circle className="h-5 w-5" />
            )}
          </button>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-semibold text-sm ${
                  rem.is_completed ? "line-through text-muted-foreground" : ""
                }`}
              >
                {rem.title}
              </span>
              <Badge variant="secondary">{CATEGORY_LABELS[rem.category]}</Badge>
              {isOverdue && <Badge variant="destructive">Overdue</Badge>}
              {isToday && <Badge variant="warning">Today</Badge>}
              {rem.recurrence_interval !== "none" && (
                <Badge variant="outline" className="gap-1">
                  <Repeat className="h-3 w-3" />
                  {rem.recurrence_interval}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatDate(rem.remind_date, settings.date_format)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatTime12h(rem.remind_time)}
              </span>
              {rem.description && (
                <span className="truncate max-w-md">{rem.description}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => openEdit(rem)}
            aria-label="Edit reminder"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive"
            onClick={() => handleDelete(rem)}
            aria-label="Delete reminder"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Reminders & Important Dates
          </h1>
          <p className="text-sm text-muted-foreground">
            Keep track of bill due dates, renewals, birthdays, and personal tasks
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add Reminder
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "upcoming" | "completed")}
        >
          <TabsList>
            <TabsTrigger value="upcoming">
              Upcoming ({upcomingList.length})
            </TabsTrigger>
            <TabsTrigger value="completed">
              Completed ({completedList.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="sm:w-52">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="personal">Personal Activity</SelectItem>
            <SelectItem value="important_date">Important Date</SelectItem>
            <SelectItem value="bill_payment">Bill Payment</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs value={tab}>
        <TabsContent value="upcoming" className="mt-0">
          <Card>
            {upcomingList.length === 0 ? (
              <CardContent className="py-12 text-center space-y-2">
                <Bell className="mx-auto h-9 w-9 text-muted-foreground/40" />
                <p className="font-medium">No upcoming reminders</p>
                <p className="text-sm text-muted-foreground">
                  Add a reminder for an important date, renewal, or personal task.
                </p>
              </CardContent>
            ) : (
              <div className="divide-y">{upcomingList.map(renderReminderRow)}</div>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="completed" className="mt-0">
          <Card>
            {completedList.length === 0 ? (
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No completed reminders yet.
              </CardContent>
            ) : (
              <div className="divide-y">{completedList.map(renderReminderRow)}</div>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Reminder Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Reminder" : "Add New Reminder"}
            </DialogTitle>
            <DialogDescription>
              Schedule a one-time or recurring reminder with date and time.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rem-title">Title</Label>
              <Input
                id="rem-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Renew Vehicle Insurance"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="rem-date">Date</Label>
                <Input
                  id="rem-date"
                  type="date"
                  value={remindDate}
                  onChange={(e) => setRemindDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rem-time">Time</Label>
                <Input
                  id="rem-time"
                  type="time"
                  value={remindTime}
                  onChange={(e) => setRemindTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as ReminderCategory)}
                >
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
                <Label>Repeat</Label>
                <Select
                  value={recurrence}
                  onValueChange={(v) => setRecurrence(v as ReminderRecurrence)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Does not repeat</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="rem-desc">Description (Optional)</Label>
              <Textarea
                id="rem-desc"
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
                {submitting ? "Saving..." : editing ? "Save Changes" : "Add Reminder"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
