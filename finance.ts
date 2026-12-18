import type { Bill, BillRecurrence, Expense, Income, ReminderRecurrence } from "@/types/database";
import {
  getStartOfMonthISO,
  getStartOfWeekISO,
  getStartOfYearISO,
  getTodayISO,
  getYesterdayISO,
} from "./format";

export function calculateAvailableBalance(
  openingBalance: number,
  incomes: Pick<Income, "amount">[],
  expenses: Pick<Expense, "amount">[]
): {
  openingBalance: number;
  totalIncome: number;
  totalExpenses: number;
  availableBalance: number;
} {
  const opening = Number(openingBalance) || 0;
  const totalIncome = incomes.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalExpenses = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const availableBalance = Number((opening + totalIncome - totalExpenses).toFixed(2));

  return {
    openingBalance: Number(opening.toFixed(2)),
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    availableBalance,
  };
}

export function calculateExpenseTotals(
  expenses: Pick<Expense, "amount" | "expense_date">[],
  referenceDate = new Date()
) {
  const today = getTodayISO(referenceDate);
  const yesterday = getYesterdayISO(referenceDate);
  const weekStart = getStartOfWeekISO(referenceDate);
  const monthStart = getStartOfMonthISO(referenceDate);
  const yearStart = getStartOfYearISO(referenceDate);

  let todayTotal = 0;
  let yesterdayTotal = 0;
  let weekTotal = 0;
  let monthTotal = 0;
  let yearTotal = 0;
  let allTimeTotal = 0;

  for (const exp of expenses) {
    const amount = Number(exp.amount || 0);
    const date = exp.expense_date;
    allTimeTotal += amount;
    if (date === today) todayTotal += amount;
    if (date === yesterday) yesterdayTotal += amount;
    if (date >= weekStart && date <= today) weekTotal += amount;
    if (date >= monthStart && date <= today) monthTotal += amount;
    if (date >= yearStart && date <= today) yearTotal += amount;
  }

  return {
    todayTotal: Number(todayTotal.toFixed(2)),
    yesterdayTotal: Number(yesterdayTotal.toFixed(2)),
    weekTotal: Number(weekTotal.toFixed(2)),
    monthTotal: Number(monthTotal.toFixed(2)),
    yearTotal: Number(yearTotal.toFixed(2)),
    allTimeTotal: Number(allTimeTotal.toFixed(2)),
  };
}

export type ComputedBillUrgency = "paid" | "overdue" | "due_soon" | "upcoming";

export function getBillUrgency(
  bill: Pick<Bill, "status" | "due_date">,
  referenceDate = new Date()
): ComputedBillUrgency {
  if (bill.status === "paid") return "paid";
  const today = getTodayISO(referenceDate);
  if (bill.due_date < today) return "overdue";

  const due = new Date(`${bill.due_date}T00:00:00`);
  const ref = new Date(`${today}T00:00:00`);
  const diffDays = Math.ceil((due.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 5) return "due_soon";
  return "upcoming";
}

export function getNextBillDueDate(
  currentDateISO: string,
  interval: BillRecurrence
): string | null {
  if (interval === "none") return null;
  const [y, m, d] = currentDateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));

  if (interval === "monthly") dt.setUTCMonth(dt.getUTCMonth() + 1);
  if (interval === "quarterly") dt.setUTCMonth(dt.getUTCMonth() + 3);
  if (interval === "yearly") dt.setUTCFullYear(dt.getUTCFullYear() + 1);

  return dt.toISOString().slice(0, 10);
}

export function getNextReminderDate(
  currentDateISO: string,
  interval: ReminderRecurrence
): string | null {
  if (interval === "none") return null;
  const [y, m, d] = currentDateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));

  if (interval === "daily") dt.setUTCDate(dt.getUTCDate() + 1);
  if (interval === "weekly") dt.setUTCDate(dt.getUTCDate() + 7);
  if (interval === "monthly") dt.setUTCMonth(dt.getUTCMonth() + 1);
  if (interval === "yearly") dt.setUTCFullYear(dt.getUTCFullYear() + 1);

  return dt.toISOString().slice(0, 10);
}
