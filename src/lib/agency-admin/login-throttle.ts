import "server-only";

import { createHmac } from "node:crypto";

import { AdminLoginFailure, AdminLoginLock } from "@/lib/models/admin-login-throttle";
import { connectToDatabase } from "@/lib/mongoose";

/**
 * Brute-force limits for `/admin/login`. Only failed attempts count; a
 * signed-in admin's normal requests are never limited.
 *
 * - Per IP: 5 failures in 15 minutes blocks that IP until the oldest of
 *   them is 15 minutes old.
 * - Account-wide (every IP together): 20 failures in an hour locks sign-in
 *   for everyone for 30 minutes. Failures from before a lock ended don't
 *   count toward the next one.
 *
 * IPs are stored only as a keyed HMAC.
 */

const MINUTE_MS = 60 * 1000;

export const LOGIN_LIMITS = {
  ip: { maxFailures: 5, windowMs: 15 * MINUTE_MS },
  account: { maxFailures: 20, windowMs: 60 * MINUTE_MS, lockMs: 30 * MINUTE_MS },
} as const;

const ACCOUNT_SUBJECT = "account";
const LOCK_ID = "account";

export function hashLoginIp(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(`admin-login-ip:${ip}`).digest("hex");
}

export type LoginBlock = "ip" | "account" | null;

export async function getLoginBlock(ipHash: string, now: Date = new Date()): Promise<LoginBlock> {
  await connectToDatabase();
  const lock = await AdminLoginLock.findById(LOCK_ID).lean();
  if (lock && lock.lockedUntil > now) return "account";

  const ipFailures = await AdminLoginFailure.countDocuments({
    scope: "ip",
    subjectHash: ipHash,
    createdAt: { $gt: new Date(now.getTime() - LOGIN_LIMITS.ip.windowMs) },
  });
  return ipFailures >= LOGIN_LIMITS.ip.maxFailures ? "ip" : null;
}

/** Records one failure. `lockedNow` is true only for the failure that started a new account lock. */
export async function recordLoginFailure(
  ipHash: string,
  now: Date = new Date(),
): Promise<{ lockedNow: boolean; lockedUntil?: Date }> {
  await connectToDatabase();
  await AdminLoginFailure.insertMany([
    { scope: "ip", subjectHash: ipHash, createdAt: now, expiresAt: new Date(now.getTime() + LOGIN_LIMITS.ip.windowMs) },
    {
      scope: "account",
      subjectHash: ACCOUNT_SUBJECT,
      createdAt: now,
      expiresAt: new Date(now.getTime() + LOGIN_LIMITS.account.windowMs),
    },
  ]);

  const previousLock = await AdminLoginLock.findById(LOCK_ID).lean();
  const windowStart = now.getTime() - LOGIN_LIMITS.account.windowMs;
  const since = new Date(Math.max(windowStart, previousLock ? previousLock.lockedUntil.getTime() : 0));
  const accountFailures = await AdminLoginFailure.countDocuments({
    scope: "account",
    subjectHash: ACCOUNT_SUBJECT,
    createdAt: { $gt: since },
  });
  if (accountFailures < LOGIN_LIMITS.account.maxFailures) return { lockedNow: false };

  const lockedUntil = new Date(now.getTime() + LOGIN_LIMITS.account.lockMs);
  try {
    // Only replaces a lock that has already ended, so two failures racing
    // past the limit start one lock (and send one alert), not two.
    const result = await AdminLoginLock.updateOne(
      { _id: LOCK_ID, lockedUntil: { $lte: now } },
      {
        $set: {
          lockedAt: now,
          lockedUntil,
          expiresAt: new Date(lockedUntil.getTime() + LOGIN_LIMITS.account.windowMs),
        },
      },
      { upsert: true },
    );
    const started = result.upsertedCount === 1 || result.modifiedCount === 1;
    return started ? { lockedNow: true, lockedUntil } : { lockedNow: false };
  } catch (error) {
    // The upsert collides with a lock that is still active: already locked.
    if ((error as { code?: number }).code === 11000) return { lockedNow: false };
    throw error;
  }
}

/** After a successful sign-in, that IP starts again from zero. */
export async function clearIpFailures(ipHash: string): Promise<void> {
  await connectToDatabase();
  await AdminLoginFailure.deleteMany({ scope: "ip", subjectHash: ipHash });
}
