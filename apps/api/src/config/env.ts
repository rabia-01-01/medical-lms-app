import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const emptyToUndefined = (val: unknown): unknown =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(["development", "production", "test"]).default("development"),
  ),
  PORT: z.coerce.number().default(8000),
  WEB_ORIGIN: z.preprocess(emptyToUndefined, z.string().default("http://localhost:5173")),
  SUPABASE_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().default("http://localhost:54321"),
  ),
  SUPABASE_ANON_KEY: z.preprocess(emptyToUndefined, z.string().min(1).default("dummy-anon-key")),
  SUPABASE_SERVICE_ROLE_KEY: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default("dummy-service-role-key"),
  ),
  STORAGE_SIGNING_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default("medprep-local-storage-hmac-secret"),
  ),
  LOG_LEVEL: z.preprocess(emptyToUndefined, z.string().default("info")),
  GROQ_API_KEY: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default("gsk_development_placeholder_key"),
  ),
  GROQ_MODEL: z.preprocess(emptyToUndefined, z.string().default("llama-3.3-70b-versatile")),
  GROQ_FALLBACK_MODEL: z.preprocess(emptyToUndefined, z.string().default("llama-3.1-8b-instant")),
  GROQ_TIMEOUT_MS: z.coerce.number().default(30000),
  GROQ_MAX_RETRIES: z.coerce.number().default(3),
});

export const env = envSchema.parse(process.env);

export function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed.length === 0 ||
    trimmed.startsWith("dummy-") ||
    trimmed.startsWith("your-") ||
    trimmed.includes("placeholder")
  );
}

/**
 * Accepts both legacy Supabase JWT keys (3-part dot-separated) and new
 * Supabase API keys (sb_publishable_... / sb_secret_...).
 */
export function isValidSupabaseKeyFormat(
  key: string | undefined,
  kind: "anon" | "service",
): boolean {
  if (!key || isPlaceholderValue(key)) return false;
  if (kind === "anon" && key.startsWith("sb_publishable_")) return key.length >= 20;
  if (kind === "service" && key.startsWith("sb_secret_")) return key.length >= 20;
  const parts = key.split(".");
  return parts.length === 3 && parts.every((p) => p.length > 0);
}

export function isSupabaseConfigured(): boolean {
  if (process.env.NODE_ENV === "test") return false;
  const url = env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || url.includes("localhost") || url.includes("placeholder")) return false;
  return isValidSupabaseKeyFormat(key, "service");
}

export function isSupabaseAuthConfigured(): boolean {
  if (process.env.NODE_ENV === "test") return false;
  const url = env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;
  if (!url || url.includes("localhost") || url.includes("placeholder")) return false;
  return isValidSupabaseKeyFormat(key, "anon");
}

/**
 * Returns non-secret diagnostic hints when backend Supabase env vars are missing
 * or misconfigured (e.g. accidentally prefixed with VITE_).
 */
export function getSupabaseConfigIssues(): string[] {
  const issues: string[] = [];
  if (!process.env.SUPABASE_URL && process.env.VITE_SUPABASE_URL) {
    issues.push(
      "apps/api/.env defines VITE_SUPABASE_URL instead of SUPABASE_URL. Rename it to SUPABASE_URL.",
    );
  }
  if (!process.env.SUPABASE_ANON_KEY && process.env.VITE_SUPABASE_ANON_KEY) {
    issues.push(
      "apps/api/.env defines VITE_SUPABASE_ANON_KEY instead of SUPABASE_ANON_KEY. Rename it to SUPABASE_ANON_KEY.",
    );
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.VITE_SUPABASE_SERVICE_ROLE_KEY) {
    issues.push(
      "apps/api/.env defines VITE_SUPABASE_SERVICE_ROLE_KEY instead of SUPABASE_SERVICE_ROLE_KEY. Rename it to SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && !isValidSupabaseKeyFormat(process.env.SUPABASE_SERVICE_ROLE_KEY, "service")) {
    issues.push(
      "SUPABASE_SERVICE_ROLE_KEY is missing, a placeholder, or not a valid Supabase service_role JWT or sb_secret_ key.",
    );
  }
  return issues;
}

export function formatSupabaseErrorMessage(rawMessage: string): string {
  if (/invalid api key/i.test(rawMessage)) {
    const hints = getSupabaseConfigIssues();
    const hintSuffix =
      hints.length > 0
        ? ` ${hints.join(" ")}`
        : " Verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in apps/api/.env belong to the same Supabase project (no VITE_ prefix on backend keys).";
    return `Supabase configuration error: Invalid API key.${hintSuffix}`;
  }
  return rawMessage;
}
