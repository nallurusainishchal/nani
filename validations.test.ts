import { describe, expect, it } from "vitest";
import {
  billSchema,
  createFolderSchema,
  expenseSchema,
  incomeSchema,
  noteSchema,
  registerSchema,
  reminderSchema,
  validateUploadFile,
} from "@/lib/validations";

describe("Zod Validation Schemas", () => {
  it("validates registration passwords match", () => {
    const bad = registerSchema.safeParse({
      fullName: "Aarav Sharma",
      email: "aarav@example.com",
      password: "Password123!",
      confirmPassword: "DifferentPassword",
    });
    expect(bad.success).toBe(false);

    const good = registerSchema.safeParse({
      fullName: "Aarav Sharma",
      email: "aarav@example.com",
      password: "Password123!",
      confirmPassword: "Password123!",
    });
    expect(good.success).toBe(true);
  });

  it("rejects non-positive expenses and accepts valid expenses", () => {
    expect(
      expenseSchema.safeParse({
        name: "Lunch",
        amount: -10,
        expense_date: "2026-12-14",
        category: "Food",
        payment_method: "UPI",
      }).success
    ).toBe(false);

    expect(
      expenseSchema.safeParse({
        name: "Lunch",
        amount: 250,
        expense_date: "2026-12-14",
        category: "Food",
        payment_method: "UPI",
      }).success
    ).toBe(true);
  });

  it("validates income, bills, notes, folders, and reminders", () => {
    expect(
      incomeSchema.safeParse({
        source: "Salary",
        amount: 75000,
        income_date: "2026-12-01",
      }).success
    ).toBe(true);

    expect(
      billSchema.safeParse({
        name: "Internet",
        category: "Internet",
        amount: 999,
        due_date: "2026-12-20",
        is_recurring: true,
        recurrence_interval: "monthly",
      }).success
    ).toBe(true);

    expect(
      noteSchema.safeParse({
        title: "Bank Info",
        content: "Customer care details",
        category: "Finance",
      }).success
    ).toBe(true);

    expect(
      reminderSchema.safeParse({
        title: "Renew Passport",
        remind_date: "2027-01-10",
        remind_time: "10:30",
        category: "important_date",
      }).success
    ).toBe(true);

    expect(
      createFolderSchema.safeParse({
        name: "Certificates 2026",
      }).success
    ).toBe(true);
  });
});

describe("File Upload Validation", () => {
  it("allows supported document types within size limit", () => {
    const res = validateUploadFile(
      { name: "passport.pdf", type: "application/pdf", size: 1024 * 500 },
      "document"
    );
    expect(res).toEqual({ valid: true, extension: "pdf" });
  });

  it("blocks executable or unsupported files", () => {
    const res = validateUploadFile(
      { name: "malware.exe", type: "application/x-msdownload", size: 2048 },
      "document"
    );
    expect(res.valid).toBe(false);
  });

  it("blocks empty or oversized files", () => {
    expect(
      validateUploadFile(
        { name: "empty.pdf", type: "application/pdf", size: 0 },
        "document"
      ).valid
    ).toBe(false);

    expect(
      validateUploadFile(
        {
          name: "huge.pdf",
          type: "application/pdf",
          size: 30 * 1024 * 1024,
        },
        "document"
      ).valid
    ).toBe(false);
  });

  it("restricts receipts to PDF and images", () => {
    expect(
      validateUploadFile(
        { name: "receipt.png", type: "image/png", size: 50000 },
        "receipt"
      ).valid
    ).toBe(true);

    expect(
      validateUploadFile(
        { name: "notes.txt", type: "text/plain", size: 1000 },
        "receipt"
      ).valid
    ).toBe(false);
  });
});
