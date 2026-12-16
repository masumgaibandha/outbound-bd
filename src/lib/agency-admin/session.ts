import "server-only";

import { createHash, createHmac, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";

import { getAdminLoginEnv, type AdminLoginEnv } from "@/lib/agency-admin/env";
import { passwordFingerprint } from "@/lib/agency-admin/password";
import { adminSessionCookieName, signSessionCookie, verifySessionCookie } from "@/lib/agency-admin/session-cookie";
import { AdminSession } from "@/lib/models/admin-session";
import { connectToDatabase } from "@/lib/mongoose";

/**
 * `/admin` sign-in sessions. The cookie (see `session-cookie.ts`) carries a
 * random id; the `adminsessions` record holds its SHA-256 and the timers.
 *
 * - Default: ends after 12 hours idle or 7 days in total, and the cookie
 *   has no Max-Age, so it also ends when the browser closes.
 * - "Keep me signed in": 7 days idle, 30 days in total, 30-day cookie.
 * - Every session stores a fingerprint of `ADMIN_PASSWORD_HASH`; a new hash
 *   (a changed password) signs every session out.
 * - Idle time is refreshed at most every 15 minutes, so reads stay cheap.
 */

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const SESSION_TIMING = {
  default: { idleMs: 12 * HOUR_MS, absoluteMs: 7 * DAY_MS },
  persistent: { idleMs: 7 * DAY_MS, absoluteMs: 30 * DAY_MS },
  touchIntervalMs: 15 * MINUTE_MS,
} as const;

/** The name timeline entries record for anything done while signed in. */
export const ADMIN_ACTOR_NAME = "Masum";

const MAX_USER_AGENT_LENGTH = 300;

export interface CurrentAdminSession {
  id: string;
  persistent: boolean;
  createdAt: Date;
  expiresAt: Date;
}

function hashSessionId(id: string): string {
  return createHash("sha256").update(id).digest("hex");
}

export function deviceKeyFor(userAgent: string, secret: string): string {
  return createHmac("sha256", secret).update(`admin-device:${userAgent}`).digest("hex");
}

function timingFor(persistent: boolean) {
  return persistent ? SESSION_TIMING.persistent : SESSION_TIMING.default;
}

export interface CreatedAdminSession {
  cookieValue: string;
  expiresAt: Date;
  persistent: boolean;
  deviceKey: string;
}

export async function createAdminSession(
  env: AdminLoginEnv,
  input: { persistent: boolean; userAgent: string | null; country: string | null; now?: Date },
): Promise<CreatedAdminSession> {
  await connectToDatabase();
  const now = input.now ?? new Date();
  const timing = timingFor(input.persistent);
  const id = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + timing.absoluteMs);
  const userAgent = (input.userAgent ?? "").slice(0, MAX_USER_AGENT_LENGTH);
  const deviceKey = deviceKeyFor(userAgent, env.sessionSecret);

  await AdminSession.create({
    tokenHash: hashSessionId(id),
    persistent: input.persistent,
    passwordFingerprint: passwordFingerprint(env.passwordHash, env.sessionSecret),
    deviceKey,
    userAgent,
    country: input.country ?? undefined,
    createdAt: now,
    lastSeenAt: now,
    idleExpiresAt: new Date(Math.min(now.getTime() + timing.idleMs, expiresAt.getTime())),
    expiresAt,
  });

  return {
    cookieValue: signSessionCookie(id, expiresAt.getTime(), env.sessionSecret),
    expiresAt,
    persistent: input.persistent,
    deviceKey,
  };
}

/** Only from a Server Action or Route Handler: Server Components can't set cookies. */
export async function setAdminSessionCookie(session: CreatedAdminSession): Promise<void> {
  const store = await cookies();
  store.set(adminSessionCookieName(), session.cookieValue, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(session.persistent ? { expires: session.expiresAt } : {}),
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(adminSessionCookieName(), "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * The session for this request's cookie, or `null` when there is none or
 * it is forged, expired (idle or absolute), signed out, or from before a
 * password change. Never throws for a bad cookie. Cached per request.
 */
export const getCurrentAdminSession = cache(async (): Promise<CurrentAdminSession | null> => {
  const env = getAdminLoginEnv();
  if (!env) return null;
  const store = await cookies();
  const verified = verifySessionCookie(store.get(adminSessionCookieName())?.value, env.sessionSecret);
  if (!verified) return null;

  await connectToDatabase();
  const record = await AdminSession.findOne({ tokenHash: hashSessionId(verified.id) }).lean();
  if (!record) return null;

  const now = new Date();
  if (record.expiresAt <= now || record.idleExpiresAt <= now) return null;
  if (record.passwordFingerprint !== passwordFingerprint(env.passwordHash, env.sessionSecret)) return null;

  if (now.getTime() - record.lastSeenAt.getTime() >= SESSION_TIMING.touchIntervalMs) {
    const idleExpiresAt = new Date(
      Math.min(now.getTime() + timingFor(record.persistent).idleMs, record.expiresAt.getTime()),
    );
    await AdminSession.updateOne({ _id: record._id }, { $set: { lastSeenAt: now, idleExpiresAt } });
  }

  return {
    id: String(record._id),
    persistent: record.persistent,
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
  };
});

export interface AdminSessionSummary {
  id: string;
  persistent: boolean;
  userAgent: string;
  country?: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

/** Every session still signed in (not expired, current password), newest activity first. */
export async function listActiveAdminSessions(): Promise<AdminSessionSummary[]> {
  const env = getAdminLoginEnv();
  if (!env) return [];
  await connectToDatabase();
  const now = new Date();
  const records = await AdminSession.find({
    expiresAt: { $gt: now },
    idleExpiresAt: { $gt: now },
    passwordFingerprint: passwordFingerprint(env.passwordHash, env.sessionSecret),
  })
    .sort({ lastSeenAt: -1 })
    .lean();
  return records.map((record) => ({
    id: String(record._id),
    persistent: record.persistent,
    userAgent: record.userAgent,
    country: record.country,
    createdAt: record.createdAt,
    lastSeenAt: record.lastSeenAt,
    expiresAt: record.expiresAt,
  }));
}

export async function deleteAdminSession(id: string): Promise<boolean> {
  await connectToDatabase();
  const result = await AdminSession.deleteOne({ _id: id });
  return result.deletedCount === 1;
}

export async function deleteAllAdminSessions(): Promise<number> {
  await connectToDatabase();
  const result = await AdminSession.deleteMany({});
  return result.deletedCount;
}
