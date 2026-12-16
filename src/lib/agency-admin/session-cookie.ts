import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The `/admin` session cookie's value: `<id>.<expiresAtMs>.<signature>`.
 * `id` is 32 random bytes (base64url); only its SHA-256 is stored in the
 * `adminsessions` collection. The HMAC (keyed with `ADMIN_SESSION_SECRET`)
 * lets `src/proxy.ts` turn away forged or expired cookies without a
 * database read; the page, action or route handler then checks the session
 * record itself (revoked, idle, password changed). Pure and synchronous, so
 * the proxy can use it.
 */

const SESSION_ID = /^[A-Za-z0-9_-]{43}$/;
const EXPIRY = /^\d{13}$/;

/** `__Host-` in production: Secure, Path=/ and no Domain are then enforced by the browser itself. */
export function adminSessionCookieName(): string {
  return process.env.NODE_ENV === "production" ? "__Host-obd_admin" : "obd_admin";
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(`obd-admin-session:${payload}`).digest("base64url");
}

export function signSessionCookie(id: string, expiresAtMs: number, secret: string): string {
  const payload = `${id}.${expiresAtMs}`;
  return `${payload}.${sign(payload, secret)}`;
}

export interface VerifiedSessionCookie {
  id: string;
  expiresAtMs: number;
}

/** `null` unless the value is well formed, signed with `secret`, and not past its absolute expiry. */
export function verifySessionCookie(
  value: string | undefined | null,
  secret: string,
  nowMs: number = Date.now(),
): VerifiedSessionCookie | null {
  if (!value || value.length > 200) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [id, expiry, signature] = parts;
  if (!SESSION_ID.test(id) || !EXPIRY.test(expiry)) return null;

  const expected = Buffer.from(sign(`${id}.${expiry}`, secret));
  const supplied = Buffer.from(signature);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;

  const expiresAtMs = Number(expiry);
  if (expiresAtMs <= nowMs) return null;
  return { id, expiresAtMs };
}
