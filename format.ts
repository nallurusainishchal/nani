import type { DateFormatOption } from "@/types/database";

export function formatCurrency(
  amount: number,
  currencySymbol = "₹",
  currencyCode = "INR"
): string {
  const numeric = Number.isFinite(amount) ? amount : 0;
  const locale = currencyCode === "INR" ? "en-IN" : "en-US";
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(numeric));

  return `${numeric < 0 ? "-" : ""}${currencySymbol}${formatted}`;
}

export function formatDate(
  dateStr: string | Date | null | undefined,
  format: DateFormatOption = "DD-MM-YYYY"
): string {
  if (!dateStr) return "—";

  let year: string;
  let month: string;
  let day: string;

  if (typeof dateStr === "string") {
    const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      [, year, month, day] = match;
    } else {
      const parsed = new Date(dateStr);
      if (Number.isNaN(parsed.getTime())) return "—";
      year = String(parsed.getFullYear());
      month = String(parsed.getMonth() + 1).padStart(2, "0");
      day = String(parsed.getDate()).padStart(2, "0");
    }
  } else {
    if (Number.isNaN(dateStr.getTime())) return "—";
    year = String(dateStr.getFullYear());
    month = String(dateStr.getMonth() + 1).padStart(2, "0");
    day = String(dateStr.getDate()).padStart(2, "0");
  }

  switch (format) {
    case "MM-DD-YYYY":
      return `${month}-${day}-${year}`;
    case "YYYY-MM-DD":
      return `${year}-${month}-${day}`;
    case "DD-MM-YYYY":
    default:
      return `${day}-${month}-${year}`;
  }
}

export function formatTime12h(timeStr: string | null | undefined): string {
  if (!timeStr) return "";
  const [hStr, mStr] = timeStr.split(":");
  const h = Number(hStr);
  const m = Number(mStr ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size < 10 && unitIndex > 0 ? Number(size.toFixed(1)) : Math.round(size)} ${units[unitIndex]}`;
}

export function getTodayISO(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getYesterdayISO(date = new Date()): string {
  const d = new Date(date);
  d.setDate(d.getDate() - 1);
  return getTodayISO(d);
}

export function getStartOfWeekISO(date = new Date()): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday start
  d.setDate(diff);
  return getTodayISO(d);
}

export function getStartOfMonthISO(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export function getStartOfYearISO(date = new Date()): string {
  return `${date.getFullYear()}-01-01`;
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._-\s]/g, "_")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
  return cleaned || "file";
}

export function getFileExtension(filename: string): string {
  const parts = filename.split(".");
  if (parts.length < 2) return "";
  return parts[parts.length - 1].toLowerCase();
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  // Protect against spreadsheet formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}
