import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireAuthUser = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  requireAuthUser: () => mockRequireAuthUser(),
}));

describe("API Route Authentication & Ownership Guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests with 401 across protected endpoints", async () => {
    mockRequireAuthUser.mockResolvedValue({
      supabase: {},
      user: null,
      error: "Unauthorized",
    });

    const { GET: getExpenses, POST: postExpense } = await import(
      "@/app/api/expenses/route"
    );
    const { GET: getDocuments } = await import("@/app/api/documents/route");
    const { GET: getSearch } = await import("@/app/api/search/route");
    const { GET: getExport } = await import("@/app/api/export/route");
    const { GET: getReceiptUrl } = await import(
      "@/app/api/storage/receipts/route"
    );

    expect((await getExpenses(new Request("http://localhost/api/expenses"))).status).toBe(401);
    expect(
      (
        await postExpense(
          new Request("http://localhost/api/expenses", {
            method: "POST",
            body: JSON.stringify({}),
          })
        )
      ).status
    ).toBe(401);
    expect((await getDocuments(new Request("http://localhost/api/documents"))).status).toBe(401);
    expect((await getSearch(new Request("http://localhost/api/search?q=test"))).status).toBe(401);
    expect((await getExport(new Request("http://localhost/api/export?type=expenses"))).status).toBe(401);
    expect(
      (
        await getReceiptUrl(
          new Request("http://localhost/api/storage/receipts?path=abc/receipt.pdf")
        )
      ).status
    ).toBe(401);
  });

  it("blocks access to another user's storage path with 403 Forbidden", async () => {
    mockRequireAuthUser.mockResolvedValue({
      supabase: {},
      user: { id: "user-1111" },
      error: null,
    });

    const { GET: getReceiptUrl } = await import(
      "@/app/api/storage/receipts/route"
    );
    const res = await getReceiptUrl(
      new Request(
        "http://localhost/api/storage/receipts?path=user-9999/receipts/expenses/secret.pdf"
      )
    );

    expect(res.status).toBe(403);
  });
});
