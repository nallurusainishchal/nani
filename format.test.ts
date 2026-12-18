import { describe, expect, it } from "vitest";
import {
  buildCsv,
  escapeCsvCell,
  formatCurrency,
  formatDate,
  formatFileSize,
  sanitizeFilename,
} from "@/lib/format";

describe("Formatting & Security Utilities", () => {
  it("formats INR and USD currencies cleanly", () => {
    expect(formatCurrency(125000.5, "₹", "INR")).toBe("₹1,25,000.50");
    expect(formatCurrency(-450, "₹", "INR")).toBe("-₹450.00");
    expect(formatCurrency(1250, "$", "USD")).toBe("$1,250.00");
  });

  it("formats dates according to user date preference", () => {
    expect(formatDate("2026-12-14", "DD-MM-YYYY")).toBe("14-12-2026");
    expect(formatDate("2026-12-14", "MM-DD-YYYY")).toBe("12-14-2026");
    expect(formatDate("2026-12-14", "YYYY-MM-DD")).toBe("2026-12-14");
  });

  it("formats file sizes human-readably", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2 MB");
  });

  it("sanitizes dangerous filenames", () => {
    expect(sanitizeFilename("../../etc/passwd?name=test.pdf")).toBe(
      ".._.._etc_passwd_name_test.pdf"
    );
    expect(sanitizeFilename("My Passport (2026).pdf")).toBe(
      "My_Passport_2026_.pdf"
    );
  });

  it("prevents CSV formula injection and escapes quotes", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(escapeCsvCell('Coffee, "Large"')).toBe('"Coffee, ""Large"""');

    const csv = buildCsv(["Name", "Amount"], [["=1+1", 50]]);
    expect(csv).toBe("Name,Amount\r\n'=1+1,50");
  });
});
