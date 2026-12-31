import { Request, Response, NextFunction } from "express";
import { createSupabaseUserClient } from "@MedPrep/database";
import { env, isSupabaseAuthConfigured } from "../config/env";

export type UserRole =
  | "PLATFORM_ADMIN"
  | "ACADEMIC_REVIEWER"
  | "INSTITUTE_ADMIN"
  | "FACULTY"
  | "CONSULTANT_AGENT"
  | "STUDENT";

const VALID_ROLES = new Set<UserRole>([
  "PLATFORM_ADMIN",
  "ACADEMIC_REVIEWER",
  "INSTITUTE_ADMIN",
  "FACULTY",
  "CONSULTANT_AGENT",
  "STUDENT",
]);

function isSupabaseJwtVerificationEnabled(): boolean {
  return isSupabaseAuthConfigured();
}

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  institutionId: string | null;
  email?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Authentication middleware.
 * Resolves user identity from trusted testing headers or Supabase JWT Authorization header.
 */
export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const supabaseAuthActive = isSupabaseJwtVerificationEnabled();

  // 1. Check for gateway/test headers ONLY when live Supabase JWT verification is disabled
  //    (prevents spoofing x-user-id / x-user-role against live Supabase).
  if (!supabaseAuthActive) {
    const headerUserId = req.headers["x-user-id"] as string;
    const headerRole = req.headers["x-user-role"] as UserRole;
    const headerInstId = (req.headers["x-institution-id"] as string) || null;

    if (headerUserId && headerRole) {
      req.user = {
        id: headerUserId,
        role: headerRole,
        institutionId: headerInstId,
      };
      next();
      return;
    }
  }

  // 2. Check Bearer Token (Supabase JWT)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7).trim();
    if (token) {
      if (supabaseAuthActive) {
        if (token.split(".").length !== 3) {
          res.status(401).json({
            success: false,
            error: {
              code: "UNAUTHORIZED",
              message: "Invalid session token format. Please sign in again.",
            },
          });
          return;
        }
        const supabase = createSupabaseUserClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, token);
        supabase.auth
          .getUser(token)
          .then(({ data, error }) => {
            if (error || !data.user) {
              res.status(401).json({
                success: false,
                error: {
                  code: "UNAUTHORIZED",
                  message: "Invalid or expired Supabase session token.",
                },
              });
              return;
            }
            const metaRole =
              (data.user.app_metadata?.role as string | undefined) ||
              (data.user.user_metadata?.role as string | undefined);
            const resolvedRole: UserRole =
              metaRole && VALID_ROLES.has(metaRole as UserRole)
                ? (metaRole as UserRole)
                : "STUDENT";
            req.user = {
              id: data.user.id,
              email: data.user.email,
              role: resolvedRole,
              institutionId:
                (data.user.app_metadata?.institution_id as string | undefined) ?? null,
            };
            next();
          })
          .catch(() => {
            res.status(401).json({
              success: false,
              error: {
                code: "UNAUTHORIZED",
                message: "Could not verify Supabase session token.",
              },
            });
          });
        return;
      }

      // Local/test non-JWT fallback token (only when Supabase Auth is not configured and not production)
      if (process.env.NODE_ENV === "production") {
        res.status(401).json({
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Valid Supabase JWT bearer token required.",
          },
        });
        return;
      }

      req.user = {
        id: token.startsWith("usr-") ? token : "usr-auth-token-id",
        role: "FACULTY",
        institutionId: null,
      };
      next();
      return;
    }
  }

  // Fallback for offline local development ONLY when Supabase Auth is not configured
  if (!supabaseAuthActive && process.env.NODE_ENV === "development") {
    req.user = {
      id: "usr-dev-faculty",
      role: "FACULTY",
      institutionId: "inst-dev-01",
    };
    next();
    return;
  }

  res.status(401).json({
    success: false,
    error: {
      code: "UNAUTHORIZED",
      message: "Authentication token or credentials missing.",
    },
  });
}
