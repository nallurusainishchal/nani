"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  FileText,
  Receipt,
  Search,
  StickyNote,
  TrendingDown,
  TrendingUp,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useUser } from "@/components/providers/UserContext";
import { formatCurrency, formatDate } from "@/lib/format";

export interface GlobalSearchResult {
  id: string;
  type: "document" | "expense" | "income" | "bill" | "note" | "reminder";
  title: string;
  subtitle: string;
  href: string;
}

const TYPE_META: Record<
  GlobalSearchResult["type"],
  { label: string; icon: React.ComponentType<{ className?: string }>; badgeClass: string }
> = {
  document: {
    label: "Document",
    icon: FileText,
    badgeClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  },
  expense: {
    label: "Expense",
    icon: TrendingDown,
    badgeClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  },
  income: {
    label: "Income",
    icon: TrendingUp,
    badgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  bill: {
    label: "Bill",
    icon: Receipt,
    badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  note: {
    label: "Note",
    icon: StickyNote,
    badgeClass: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  },
  reminder: {
    label: "Reminder",
    icon: Bell,
    badgeClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
};

export function GlobalSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { settings } = useUser();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResult[]>([]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        const mapped: GlobalSearchResult[] = [];

        for (const doc of data.documents ?? []) {
          mapped.push({
            id: doc.id,
            type: "document",
            title: doc.name,
            subtitle: `${doc.file_type.toUpperCase()} • Uploaded ${formatDate(doc.created_at, settings.date_format)}`,
            href: `/documents?preview=${doc.id}`,
          });
        }

        for (const exp of data.expenses ?? []) {
          mapped.push({
            id: exp.id,
            type: "expense",
            title: exp.name,
            subtitle: `${formatCurrency(Number(exp.amount), settings.currency_symbol, settings.currency_code)} • ${exp.category} • ${formatDate(exp.expense_date, settings.date_format)}`,
            href: `/expenses?highlight=${exp.id}`,
          });
        }

        for (const inc of data.income ?? []) {
          mapped.push({
            id: inc.id,
            type: "income",
            title: inc.source,
            subtitle: `${formatCurrency(Number(inc.amount), settings.currency_symbol, settings.currency_code)} • ${formatDate(inc.income_date, settings.date_format)}`,
            href: `/income?highlight=${inc.id}`,
          });
        }

        for (const bill of data.bills ?? []) {
          mapped.push({
            id: bill.id,
            type: "bill",
            title: bill.name,
            subtitle: `${formatCurrency(Number(bill.amount), settings.currency_symbol, settings.currency_code)} • Due ${formatDate(bill.due_date, settings.date_format)} • ${bill.status}`,
            href: `/bills?highlight=${bill.id}`,
          });
        }

        for (const note of data.notes ?? []) {
          mapped.push({
            id: note.id,
            type: "note",
            title: note.title,
            subtitle: `${note.category} • Updated ${formatDate(note.updated_at, settings.date_format)}`,
            href: `/notes?open=${note.id}`,
          });
        }

        for (const rem of data.reminders ?? []) {
          mapped.push({
            id: rem.id,
            type: "reminder",
            title: rem.title,
            subtitle: `${formatDate(rem.remind_date, settings.date_format)} • ${rem.is_completed ? "Completed" : "Upcoming"}`,
            href: `/reminders?highlight=${rem.id}`,
          });
        }

        setResults(mapped);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, settings]);

  function handleSelect(item: GlobalSearchResult) {
    onOpenChange(false);
    router.push(item.href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl p-0 gap-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Global Search</DialogTitle>
        </DialogHeader>
        <div className="flex items-center border-b px-4 py-3 gap-2.5">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documents, expenses, income, bills, notes, reminders..."
            className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 h-8"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Type a keyword to search across your entire MY LIFE workspace.
            </div>
          ) : loading && results.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Searching...
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No matching records found for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item) => {
                const meta = TYPE_META[item.type];
                const Icon = meta.icon;
                return (
                  <button
                    key={`${item.type}-${item.id}`}
                    onClick={() => handleSelect(item)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-accent transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${meta.badgeClass}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm truncate">
                            {item.title}
                          </span>
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
