import { createClient } from "@supabase/supabase-js";

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || "";
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "";

const supabaseUrl = rawUrl || "https://placeholder-project.supabase.co";
const supabaseAnonKey = rawKey || "placeholder-anon-key";

export const isSupabaseConfigured = Boolean(
  rawUrl &&
  rawKey &&
  !rawUrl.includes("placeholder") &&
  !rawKey.includes("placeholder") &&
  rawKey !== "your-supabase-anon-key",
);

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export async function isGoogleOAuthEnabled(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey },
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return false;
    const data = (await res.json()) as { external?: { google?: boolean } };
    return data?.external?.google === true;
  } catch {
    return false;
  }
}
