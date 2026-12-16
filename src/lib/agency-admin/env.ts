import "server-only";

import { parsePasswordHash } from "@/lib/agency-admin/password";

/**
 * Server-only environment accessors for the agency leads admin at `/admin`
 * (Round 4A). Deliberately separate from `src/lib/masterclass/env.ts` — the
 * two admin surfaces (`/admin` and `/masterclass/admin`) are independently
 * gated, independently credentialed, and must never share a secret. See
 * CLAUDE.md's "Round 4A: agency leads admin" note for why this surface
 * exists and how it relates to the previously-removed general agency
 * dashboard. Every function reads `process.env` lazily, only when called.
 */

export interface AgencyAdminAuthEnv {
  username: string;
  password: string;
}

/** `null` if either credential is missing — `/admin` fails closed, never with a default credential. */
export function getAgencyAdminAuthEnv(): AgencyAdminAuthEnv | null {
  const username = process.env.AGENCY_ADMIN_USER;
  const password = process.env.AGENCY_ADMIN_PASSWORD;
  if (!username || !password) return null;
  return { username, password };
}

/** `null` if the rate-limit secret is missing — same fail-closed contract as the credentials above. */
export function getAgencyAdminRateLimitSecret(): string | null {
  const secret = process.env.AGENCY_ADMIN_RATE_LIMIT_SECRET;
  return secret && secret.length > 0 ? secret : null;
}

/**
 * Which sign-in `/admin` uses. Unset, empty or anything unknown is
 * `"basic"`: exactly the original HTTP Basic Auth behaviour, so deploying
 * the sign-in page changes nothing until this is set on purpose.
 * - `"both"`: a sign-in session or the old Basic credentials.
 * - `"session"`: a sign-in session only.
 */
export type AdminAuthMode = "basic" | "both" | "session";

export function getAdminAuthMode(): AdminAuthMode {
  const raw = process.env.ADMIN_AUTH_MODE?.trim().toLowerCase();
  return raw === "both" || raw === "session" ? raw : "basic";
}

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
