import "server-only";
import { headers } from "next/headers";

import { getAdminAuthMode, getAdminLoginEnv, getAgencyAdminRateLimitSecret } from "@/lib/agency-admin/env";
import { sendAdminLoginAlert } from "@/lib/agency-admin/login-alert";
import { clearIpFailures, getLoginBlock, hashLoginIp, recordLoginFailure } from "@/lib/agency-admin/login-throttle";
import { ORIGIN_REJECTED_MESSAGE } from "@/lib/agency-admin/messages";
import { expectedOriginFromRequestHeaders } from "@/lib/agency-admin/origin";
import { verifyPassword } from "@/lib/agency-admin/password";
import { createAdminSession, setAdminSessionCookie } from "@/lib/agency-admin/session";
import { timingSafeStringEqual } from "@/lib/masterclass/timing-safe-equal";
import { isRequestSameOrigin } from "@/lib/masterclass/origin-validation";
import { extractClientIp, extractClientUserAgent } from "@/lib/masterclass/request-context";
import { AdminKnownDevice } from "@/lib/models/admin-known-device";

/**
 * One `/admin/login` attempt, shared by the sign-in page and the in-place
 * "Sign in again" dialog. The same message for a wrong email and a wrong
 * password, and scrypt runs for every attempt, so neither the message nor
 * the timing says whether the email exists.
 */

export const INVALID_CREDENTIALS_MESSAGE = "Email or password is incorrect.";
export const TOO_MANY_ATTEMPTS_MESSAGE = "Too many sign-in attempts. Please try again later.";
export const SIGN_IN_UNAVAILABLE_MESSAGE = "Sign-in is not available right now.";
export const SIGN_IN_FAILED_MESSAGE = "Something went wrong. Please try again.";

const MAX_EMAIL_LENGTH = 320;
const KNOWN_DEVICE_DAYS = 180;

export type SignInResult = { ok: true } | { ok: false; message: string };

async function rememberDevice(deviceKey: string, now: Date): Promise<boolean> {
  const result = await AdminKnownDevice.updateOne(
    { deviceKey },
    {
      $set: { lastSeenAt: now, expiresAt: new Date(now.getTime() + KNOWN_DEVICE_DAYS * 24 * 60 * 60 * 1000) },
      $setOnInsert: { firstSeenAt: now },
    },
    { upsert: true },
  );
  return result.upsertedCount === 1;
}

export async function attemptAdminSignIn(formData: FormData): Promise<SignInResult> {
  if (getAdminAuthMode() === "basic") return { ok: false, message: SIGN_IN_UNAVAILABLE_MESSAGE };
  const env = getAdminLoginEnv();
  if (!env) return { ok: false, message: SIGN_IN_UNAVAILABLE_MESSAGE };

  const headerList = await headers();
  const expectedOrigin = expectedOriginFromRequestHeaders(headerList);
  if (!expectedOrigin || !isRequestSameOrigin(headerList, [expectedOrigin])) {
    return { ok: false, message: ORIGIN_REJECTED_MESSAGE };
  }

  const ip = extractClientIp(headerList);
  const userAgent = extractClientUserAgent(headerList);
  const country = headerList.get("x-vercel-ip-country")?.trim().slice(0, 2).toUpperCase() || null;
  const ipHash = hashLoginIp(ip ?? "unknown", getAgencyAdminRateLimitSecret() ?? env.sessionSecret);

  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, MAX_EMAIL_LENGTH);
  const password = String(formData.get("password") ?? "");
  const persistent = formData.get("keep") === "on";

  try {
    if (await getLoginBlock(ipHash)) return { ok: false, message: TOO_MANY_ATTEMPTS_MESSAGE };

    // Both checks always run, in this order, whatever the email.
    const passwordMatches = await verifyPassword(password, env.passwordHash);
    const emailMatches = timingSafeStringEqual(email, env.email);

    if (!emailMatches || !passwordMatches) {
      const failure = await recordLoginFailure(ipHash);
      if (failure.lockedNow) {
        const at = new Date();
        const alert = await sendAdminLoginAlert({
          kind: "lockout",
          at,
          ip,
          country,
          userAgent,
          eventId: String(at.getTime()),
          lockedUntil: failure.lockedUntil,
        });
        if (!alert.ok) {
          console.error(JSON.stringify({ event: "admin_login_alert_failed", kind: "lockout", errorCode: alert.errorCode }));
        }
      }
      return { ok: false, message: INVALID_CREDENTIALS_MESSAGE };
    }

    await clearIpFailures(ipHash);
    const now = new Date();
    const session = await createAdminSession(env, { persistent, userAgent, country, now });
    await setAdminSessionCookie(session);

    if (await rememberDevice(session.deviceKey, now)) {
      const alert = await sendAdminLoginAlert({
        kind: "new-device",
        at: now,
        ip,
        country,
        userAgent,
        eventId: `${session.deviceKey.slice(0, 16)}-${now.getTime()}`,
      });
      if (!alert.ok) {
        console.error(JSON.stringify({ event: "admin_login_alert_failed", kind: "new-device", errorCode: alert.errorCode }));
      }
    }
    return { ok: true };
  } catch (error) {
    console.error(
      JSON.stringify({ event: "admin_sign_in_failed", errorCode: error instanceof Error ? error.name : "UNKNOWN" }),
    );
    return { ok: false, message: SIGN_IN_FAILED_MESSAGE };
  }
}
