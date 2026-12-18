export const DEFAULT_FOLDERS = [
  { name: "Personal Documents", color: "indigo" },
  { name: "Education Documents", color: "blue" },
  { name: "Certificates", color: "amber" },
  { name: "Identity Documents", color: "emerald" },
  { name: "Financial Documents", color: "violet" },
  { name: "Bills and Receipts", color: "rose" },
  { name: "Other Documents", color: "slate" },
] as const;

export const EXPENSE_CATEGORIES = [
  "Food",
  "Travel",
  "Shopping",
  "Education",
  "Electricity",
  "Mobile Recharge",
  "Internet",
  "Entertainment",
  "Healthcare",
  "Personal",
  "Other",
] as const;

export const PAYMENT_METHODS = [
  "UPI",
  "Cash",
  "Debit Card",
  "Credit Card",
  "Net Banking",
  "Bank Transfer",
  "Other",
] as const;

export const BILL_CATEGORIES = [
  "Electricity",
  "Water",
  "Mobile",
  "Internet",
  "Education Fees",
  "Subscriptions",
  "Other Payments",
] as const;

export const DEFAULT_NOTE_CATEGORIES = [
  "General",
  "Personal",
  "Passwords & IDs",
  "Finance",
  "Study & Career",
  "Health",
  "Ideas",
] as const;

export const CURRENCY_OPTIONS = [
  { code: "INR", symbol: "₹", label: "Indian Rupee (₹)" },
  { code: "USD", symbol: "$", label: "US Dollar ($)" },
  { code: "EUR", symbol: "€", label: "Euro (€)" },
  { code: "GBP", symbol: "£", label: "British Pound (£)" },
  { code: "AED", symbol: "AED ", label: "UAE Dirham (AED)" },
  { code: "SGD", symbol: "S$", label: "Singapore Dollar (S$)" },
] as const;

export const DATE_FORMAT_OPTIONS = [
  { value: "DD-MM-YYYY", label: "DD-MM-YYYY (e.g. 14-12-2026)" },
  { value: "MM-DD-YYYY", label: "MM-DD-YYYY (e.g. 12-14-2026)" },
  { value: "YYYY-MM-DD", label: "YYYY-MM-DD (e.g. 2026-12-14)" },
] as const;

export const STORAGE_BUCKET =
  process.env.SUPABASE_STORAGE_BUCKET || "mylife-private";

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB per file
export const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per receipt

export const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "csv",
  "txt",
  "md",
  "json",
  "ppt",
  "pptx",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "zip",
]);

export const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "application/csv",
  "text/plain",
  "text/markdown",
  "application/json",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/zip",
  "application/x-zip-compressed",
]);

export const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const FOLDER_COLOR_STYLES: Record<string, string> = {
  indigo: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  slate: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
};
