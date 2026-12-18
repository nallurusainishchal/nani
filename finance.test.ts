import { describe, expect, it } from "vitest";
import {
  calculateAvailableBalance,
  calculateExpenseTotals,
  getBillUrgency,
  getNextBillDueDate,
  getNextReminderDate,
} from "@/lib/finance";

describe("Financial Calculations", () => {
  it("calculates available balance accurately from opening + income - expenses", () => {
    const result = calculateAvailableBalance(
      10000,
      [{ amount: 50000 }, { amount: 2500.5 }],
      [{ amount: 1200 }, { amount: 800.25 }]
    );

    expect(result.openingBalance).toBe(10000);
    expect(result.totalIncome).toBe(52500.5);
    expect(result.totalExpenses).toBe(2000.25);
    expect(result.availableBalance).toBe(60500.25);
  });

  it("handles negative opening balance and empty transactions", () => {
    const result = calculateAvailableBalance(-500, [], [{ amount: 250 }]);
    expect(result.availableBalance).toBe(-750);
  });

  it("calculates today, yesterday, week, month, year, and all-time expense totals", () => {
    // Monday Dec 14, 2026
    const ref = new Date(2026, 11, 14, 12, 0, 0);
    const totals = calculateExpenseTotals(
      [
        { amount: 100, expense_date: "2026-12-14" }, // today (Monday)
        { amount: 200, expense_date: "2026-12-13" }, // yesterday (Sunday - prev week)
        { amount: 300, expense_date: "2026-12-01" }, // this month
        { amount: 400, expense_date: "2026-05-10" }, // this year
        { amount: 500, expense_date: "2025-11-15" }, // last year
      ],
      ref
    );

    expect(totals.todayTotal).toBe(100);
    expect(totals.yesterdayTotal).toBe(200);
    expect(totals.weekTotal).toBe(100);
    expect(totals.monthTotal).toBe(600);
    expect(totals.yearTotal).toBe(1000);
    expect(totals.allTimeTotal).toBe(1500);
  });
});

describe("Bills & Reminders Helpers", () => {
  it("determines bill urgency states accurately", () => {
    const ref = new Date(2026, 11, 14, 10, 0, 0);
    expect(getBillUrgency({ status: "paid", due_date: "2026-12-01" }, ref)).toBe("paid");
    expect(getBillUrgency({ status: "unpaid", due_date: "2026-12-10" }, ref)).toBe("overdue");
    expect(getBillUrgency({ status: "unpaid", due_date: "2026-12-18" }, ref)).toBe("due_soon");
    expect(getBillUrgency({ status: "unpaid", due_date: "2026-12-28" }, ref)).toBe("upcoming");
  });

  it("computes next recurring bill due dates", () => {
    expect(getNextBillDueDate("2026-12-14", "monthly")).toBe("2027-01-14");
    expect(getNextBillDueDate("2026-01-15", "quarterly")).toBe("2026-04-15");
    expect(getNextBillDueDate("2026-12-14", "yearly")).toBe("2027-12-14");
    expect(getNextBillDueDate("2026-12-14", "none")).toBeNull();
  });

  it("computes next recurring reminder dates", () => {
    expect(getNextReminderDate("2026-12-14", "daily")).toBe("2026-12-15");
    expect(getNextReminderDate("2026-12-14", "weekly")).toBe("2026-12-21");
    expect(getNextReminderDate("2026-12-14", "monthly")).toBe("2027-01-14");
    expect(getNextReminderDate("2026-12-14", "yearly")).toBe("2027-12-14");
  });
});
