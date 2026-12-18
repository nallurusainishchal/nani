import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSignInWithPassword = vi.fn();
const mockSignUp = vi.fn();
const mockResetPasswordForEmail = vi.fn();
const mockSignOut = vi.fn();
const mockUpdateUser = vi.fn();
const mockEnsureBootstrapped = vi.fn();
const mockRequireAuthUser = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [],
  }),
}));

vi.mock("@/lib/supabase/config", () => ({
  getSupabaseConfig: () => ({
    url: "https://example.supabase.co",
    anonKey: "test-anon-key",
    isConfigured: true,
  }),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    opts: { cookies: { setAll: (c: { name: string; value: string; options: Record<string, unknown> }[]) => void } }
  ) => ({
    auth: {
      signInWithPassword: async (creds: unknown) => {
        const res = await mockSignInWithPassword(creds);
        if (!res.error) {
          opts.cookies.setAll([
            {
              name: "sb-test-auth-token",
              value: "jwt-token",
              options: {
                httpOnly: true,
                path: "/",
                maxAge: 3600,
                expires: new Date(Date.now() + 3600_000),
              },
            },
          ]);
        }
        return res;
      },
    },
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      signUp: mockSignUp,
      resetPasswordForEmail: mockResetPasswordForEmail,
      signOut: mockSignOut,
    },
  }),
  ensureUserBootstrapped: (...args: unknown[]) => mockEnsureBootstrapped(...args),
  requireAuthUser: () => mockRequireAuthUser(),
}));

describe("Auth API Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("logs in with Remember Me enabled and sets persistent cookie", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: "user-1", email: "user@example.com" } },
      error: null,
    });

    const { POST } = await import("@/app/api/auth/login/route");
    const res = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "user@example.com",
          password: "Password123",
          rememberMe: true,
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(mockEnsureBootstrapped).toHaveBeenCalledTimes(1);
    expect(res.cookies.get("mylife_remember_me")?.value).toBe("1");
    expect(res.cookies.get("sb-test-auth-token")?.maxAge).toBe(3600);
  });

  it("logs in with Remember Me disabled and strips maxAge/expires for session-only cookie", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: "user-1", email: "user@example.com" } },
      error: null,
    });

    const { POST } = await import("@/app/api/auth/login/route");
    const res = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "user@example.com",
          password: "Password123",
          rememberMe: false,
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(res.cookies.get("mylife_remember_me")?.value).toBe("0");
    expect(res.cookies.get("sb-test-auth-token")?.maxAge).toBeUndefined();
    expect(res.cookies.get("sb-test-auth-token")?.expires).toBeUndefined();
  });

  it("rejects invalid credentials with 401", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid login credentials" },
    });

    const { POST } = await import("@/app/api/auth/login/route");
    const res = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "user@example.com",
          password: "WrongPassword1",
          rememberMe: true,
        }),
      })
    );

    expect(res.status).toBe(401);
  });

  it("prevents duplicate email registration when Supabase returns empty identities", async () => {
    mockSignUp.mockResolvedValue({
      data: {
        user: { id: "fake-id", email: "dup@example.com", identities: [] },
        session: null,
      },
      error: null,
    });

    const { POST } = await import("@/app/api/auth/register/route");
    const res = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          fullName: "Test User",
          email: "dup@example.com",
          password: "Password123",
          confirmPassword: "Password123",
        }),
      })
    );

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.code).toBe("EMAIL_EXISTS");
  });

  it("creates a new account when email is unique", async () => {
    mockSignUp.mockResolvedValue({
      data: {
        user: {
          id: "new-id",
          email: "fresh@example.com",
          identities: [{ id: "id-1" }],
        },
        session: { access_token: "tok" },
      },
      error: null,
    });

    const { POST } = await import("@/app/api/auth/register/route");
    const res = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          fullName: "Fresh User",
          email: "fresh@example.com",
          password: "Password123",
          confirmPassword: "Password123",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(mockEnsureBootstrapped).toHaveBeenCalledTimes(1);
  });

  it("handles forgot-password and logout endpoints", async () => {
    mockResetPasswordForEmail.mockResolvedValue({ error: null });
    mockSignOut.mockResolvedValue({ error: null });

    const { POST: forgotPost } = await import(
      "@/app/api/auth/forgot-password/route"
    );
    const { POST: logoutPost } = await import("@/app/api/auth/logout/route");

    const fRes = await forgotPost(
      new Request("http://localhost/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: "user@example.com" }),
      })
    );
    expect(fRes.status).toBe(200);

    const lRes = await logoutPost();
    expect(lRes.status).toBe(200);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it("verifies current password before updating password in change-password", async () => {
    mockRequireAuthUser.mockResolvedValue({
      supabase: {
        auth: {
          signInWithPassword: mockSignInWithPassword,
          updateUser: mockUpdateUser,
        },
      },
      user: { id: "user-1", email: "user@example.com" },
    });

    mockSignInWithPassword.mockResolvedValueOnce({
      error: { message: "Invalid login credentials" },
    });

    const { POST } = await import("@/app/api/auth/change-password/route");
    const badRes = await POST(
      new Request("http://localhost/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: "WrongPassword1",
          newPassword: "NewPassword123",
          confirmPassword: "NewPassword123",
        }),
      })
    );
    expect(badRes.status).toBe(401);
    expect(mockUpdateUser).not.toHaveBeenCalled();

    mockSignInWithPassword.mockResolvedValueOnce({ error: null });
    mockUpdateUser.mockResolvedValueOnce({ error: null });

    const okRes = await POST(
      new Request("http://localhost/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: "OldPassword123",
          newPassword: "NewPassword123",
          confirmPassword: "NewPassword123",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(mockUpdateUser).toHaveBeenCalledWith({ password: "NewPassword123" });
  });
});
