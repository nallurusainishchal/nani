import { z } from "zod";
import {
  ALLOWED_DOCUMENT_EXTENSIONS,
  ALLOWED_DOCUMENT_MIME_TYPES,
  ALLOWED_RECEIPT_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  MAX_RECEIPT_SIZE_BYTES,
} from "./constants";
import { getFileExtension } from "./format";

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const timeStringSchema = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, "Time must be in HH:MM format");

export const uuidSchema = z.string().uuid("Invalid identifier");

// Auth
export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  rememberMe: z.boolean().optional().default(true),
});

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/[0-9]/, "Password must contain at least one number");

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name is too long"),
    email: z.string().trim().email("Please enter a valid email address"),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });

// Folders
export const createFolderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Folder name is required")
    .max(120, "Folder name must be 120 characters or fewer"),
  parent_id: uuidSchema.nullable().optional(),
  color: z
    .enum(["indigo", "blue", "amber", "emerald", "violet", "rose", "slate"])
    .optional()
    .default("indigo"),
});

export const updateFolderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Folder name is required")
    .max(120, "Folder name must be 120 characters or fewer")
    .optional(),
  parent_id: uuidSchema.nullable().optional(),
  color: z
    .enum(["indigo", "blue", "amber", "emerald", "violet", "rose", "slate"])
    .optional(),
});

// Documents
export const updateDocumentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Document name is required")
    .max(255, "Document name is too long")
    .optional(),
  folder_id: uuidSchema.nullable().optional(),
  description: z.string().max(2000, "Description is too long").optional(),
  tags: z
    .array(z.string().trim().min(1).max(40))
    .max(20, "Maximum 20 tags allowed")
    .optional(),
  is_favourite: z.boolean().optional(),
  is_deleted: z.boolean().optional(),
});

export function validateUploadFile(
  file: { name: string; type: string; size: number },
  mode: "document" | "receipt" = "document"
): { valid: true; extension: string } | { valid: false; error: string } {
  const ext = getFileExtension(file.name);
  const maxBytes = mode === "receipt" ? MAX_RECEIPT_SIZE_BYTES : MAX_FILE_SIZE_BYTES;
  const maxLabel = mode === "receipt" ? "10 MB" : "25 MB";

  if (file.size <= 0) {
    return { valid: false, error: `"${file.name}" is empty.` };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the ${maxLabel} maximum file size limit.`,
    };
  }

  if (mode === "receipt") {
    if (!ALLOWED_RECEIPT_MIME_TYPES.has(file.type) && !["pdf", "jpg", "jpeg", "png", "webp"].includes(ext)) {
      return {
        valid: false,
        error: `"${file.name}" must be a PDF, JPG, PNG, or WEBP receipt.`,
      };
    }
    return { valid: true, extension: ext || "bin" };
  }

  const extAllowed = ALLOWED_DOCUMENT_EXTENSIONS.has(ext);
  const mimeAllowed = file.type ? ALLOWED_DOCUMENT_MIME_TYPES.has(file.type) : false;

  if (!extAllowed && !mimeAllowed) {
    return {
      valid: false,
      error: `"${file.name}" has an unsupported format. Supported: PDF, DOCX, XLSX, CSV, TXT, MD, JSON, PPTX, JPG, PNG, WEBP, ZIP.`,
    };
  }

  return { valid: true, extension: ext || "bin" };
}

// Expenses
export const expenseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Expense name is required")
    .max(150, "Expense name is too long"),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than zero")
    .max(999999999, "Amount is too large"),
  expense_date: dateStringSchema,
  category: z.string().trim().min(1, "Category is required").max(80),
  payment_method: z.string().trim().min(1, "Payment method is required").max(60),
  description: z.string().max(1000, "Description is too long").optional().default(""),
  receipt_path: z.string().nullable().optional(),
  receipt_name: z.string().nullable().optional(),
  receipt_mime_type: z.string().nullable().optional(),
});

// Income
export const incomeSchema = z.object({
  source: z
    .string()
    .trim()
    .min(1, "Income source is required")
    .max(150, "Income source is too long"),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than zero")
    .max(999999999, "Amount is too large"),
  income_date: dateStringSchema,
  description: z.string().max(1000, "Description is too long").optional().default(""),
});

// Bills
export const billSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Bill name is required")
    .max(150, "Bill name is too long"),
  category: z.string().trim().min(1, "Category is required").max(80),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than zero")
    .max(999999999, "Amount is too large"),
  due_date: dateStringSchema,
  description: z.string().max(1000, "Description is too long").optional().default(""),
  is_recurring: z.boolean().optional().default(false),
  recurrence_interval: z
    .enum(["none", "monthly", "quarterly", "yearly"])
    .optional()
    .default("none"),
  receipt_path: z.string().nullable().optional(),
  receipt_name: z.string().nullable().optional(),
  receipt_mime_type: z.string().nullable().optional(),
});

export const billPaymentActionSchema = z.object({
  action: z.enum(["mark_paid", "mark_unpaid"]),
  paid_date: dateStringSchema.optional(),
  payment_method: z.string().trim().min(1).max(60).optional().default("UPI"),
  notes: z.string().max(500).optional().default(""),
  create_next_recurring: z.boolean().optional().default(true),
});

// Notes
export const noteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Note title is required")
    .max(200, "Note title is too long"),
  content: z.string().max(50000, "Note content is too long").default(""),
  category: z.string().trim().min(1, "Category is required").max(80).default("General"),
  is_pinned: z.boolean().optional().default(false),
  is_favourite: z.boolean().optional().default(false),
});

// Reminders
export const reminderSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Reminder title is required")
    .max(200, "Reminder title is too long"),
  description: z.string().max(2000).optional().default(""),
  remind_date: dateStringSchema,
  remind_time: timeStringSchema.default("09:00"),
  category: z.enum(["bill_payment", "important_date", "personal"]).default("personal"),
  is_completed: z.boolean().optional().default(false),
  recurrence_interval: z
    .enum(["none", "daily", "weekly", "monthly", "yearly"])
    .optional()
    .default("none"),
});

// Settings & Profile
export const profileUpdateSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(100, "Full name is too long"),
  phone: z.string().trim().max(30).optional().default(""),
});

export const settingsUpdateSchema = z.object({
  currency_code: z.string().trim().min(2).max(10).optional(),
  currency_symbol: z.string().trim().min(1).max(8).optional(),
  date_format: z.enum(["DD-MM-YYYY", "MM-DD-YYYY", "YYYY-MM-DD"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  opening_balance: z.coerce.number().min(-999999999).max(999999999).optional(),
  in_app_notifications: z.boolean().optional(),
  browser_notifications: z.boolean().optional(),
});
