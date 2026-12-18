import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { DEFAULT_FOLDERS } from "@/lib/constants";
import { getSupabaseConfig } from "./config";

export async function createClient() {
  const { url, anonKey, isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    throw new Error(
      "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where setting cookies is ignored;
          // middleware refreshes the session cookie.
        }
      },
    },
  });
}

export async function requireAuthUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { supabase, user: null, error: "Unauthorized" as const };
  }

  return { supabase, user, error: null };
}

/**
 * Ensures profile, settings, and default folders exist for a logged-in user
 * even if they signed up before the SQL trigger was applied.
 */
export async function ensureUserBootstrapped(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: User
) {
  const fullName =
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "User";

  const [{ data: profile }, { data: settings }, { data: existingFolders }] =
    await Promise.all([
      supabase.from("profiles").select("id").eq("id", user.id).maybeSingle(),
      supabase
        .from("user_settings")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("folders")
        .select("id")
        .eq("user_id", user.id)
        .limit(1),
    ]);

  if (!profile) {
    await supabase.from("profiles").upsert({
      id: user.id,
      full_name: fullName,
      email: user.email || "",
    });
  }

  if (!settings) {
    await supabase.from("user_settings").upsert({
      user_id: user.id,
      currency_code: "INR",
      currency_symbol: "₹",
      date_format: "DD-MM-YYYY",
      theme: "system",
      opening_balance: 0,
    });
  }

  if (!existingFolders || existingFolders.length === 0) {
    await supabase.from("folders").insert(
      DEFAULT_FOLDERS.map((folder) => ({
        user_id: user.id,
        name: folder.name,
        color: folder.color,
        is_default: true,
        parent_id: null,
      }))
    );
  }
}
