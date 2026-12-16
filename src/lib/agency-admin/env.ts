import "server-only";

import { parsePasswordHash } from "@/lib/agency-admin/password";

/**
 * Server-only environment accessors for the agency admin at `/admin`.
 * Deliberately separate from `src/lib/masterclass/env.ts`: the two admin
 * surfaces (`/admin` and `/masterclass/admin`) are independently gated,
 * independently credentialed, and must never share a secret. See
 * CLAUDE.md's "Admin sign-in" note. Every function reads `process.env`
 * lazily, only when called.
 *
 * The sign-in session is the only way into `/admin` (Phase 1c). The old
 * HTTP Basic Auth (`AGENCY_ADMIN_USER`/`AGENCY_ADMIN_PASSWORD`), its rate
 * limit secret (`AGENCY_ADMIN_RATE_LIMIT_SECRET`) and `ADMIN_AUTH_MODE`
 * are not read anywhere any more.
 */

export interface AdminLoginEnv {
  /** Lower-cased. */
  email: string;
  passwordHash: string;
  sessionSecret: string;
}

/** Shorter than 32 characters is refused, the same as a missing secret. */
const MIN_SESSION_SECRET_LENGTH = 32;

/**
 * `null` unless `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` (in the colon format,
 * see `password.ts`) and `ADMIN_SESSION_SECRET` are all set and valid. The
 * sign-in page then refuses every attempt and no session cookie verifies:
 * it fails closed, never with a default.
 */
export function getAdminLoginEnv(): AdminLoginEnv | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const sessionSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!email || !email.includes("@") || !passwordHash || !sessionSecret) return null;
  if (sessionSecret.length < MIN_SESSION_SECRET_LENGTH) return null;
  if (!parsePasswordHash(passwordHash)) return null;
  return { email, passwordHash, sessionSecret };
}

/** Login alerts: `ADMIN_ALERT_EMAIL` when set, else `CONTACT_NOTIFICATION_EMAIL`. */
export function getAdminAlertRecipient(): string | null {
  const override = process.env.ADMIN_ALERT_EMAIL?.trim();
  if (override) return override;
  const fallback = process.env.CONTACT_NOTIFICATION_EMAIL?.trim();
  return fallback || null;
}
