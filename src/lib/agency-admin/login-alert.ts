import "server-only";

import { Resend } from "resend";

import { getAdminAlertRecipient } from "@/lib/agency-admin/env";
import { describeUserAgent } from "@/lib/agency-admin/user-agent";

/**
 * Security emails about `/admin` sign-in, to `ADMIN_ALERT_EMAIL` or else
 * `CONTACT_NOTIFICATION_EMAIL`, from `RESEND_FROM_EMAIL` (the internal
 * notification sender). Plain text. Never throws: a failed alert must not
 * block a sign-in, so every failure is a `{ ok: false, errorCode }`.
 *
 * - `new-device`: a successful sign-in from a browser not seen in 180 days.
 * - `lockout`: sign-in was locked after too many failed attempts.
 */

export type AdminLoginAlertKind = "new-device" | "lockout";

export interface AdminLoginAlertInput {
  kind: AdminLoginAlertKind;
  at: Date;
  ip: string | null;
  country: string | null;
  userAgent: string | null;
  /** Makes Resend's idempotency key: one email per event, even if retried. */
  eventId: string;
  lockedUntil?: Date;
}

export type AdminLoginAlertResult = { ok: true } | { ok: false; errorCode: string };

function dhakaTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function buildAdminLoginAlert(input: AdminLoginAlertInput): { subject: string; text: string } {
  const where = [input.ip ?? "unknown IP", input.country].filter(Boolean).join(", ");

  if (input.kind === "new-device") {
    const details = [
      `Time: ${dhakaTime(input.at)} (Dhaka)`,
      `Device: ${describeUserAgent(input.userAgent)}`,
      `From: ${where}`,
    ];
    return {
      subject: "New sign-in to the Outbound BD admin",
      text: [
        "Someone just signed in to the Outbound BD admin from a browser it hasn't seen before.",
        "",
        ...details,
        "",
        "If this was you, there's nothing to do.",
        "If it wasn't, sign out every session from the Account page, then set a new ADMIN_PASSWORD_HASH in Vercel and redeploy. A new hash signs out every session.",
      ].join("\n"),
    };
  }

  return {
    subject: "Admin sign-in locked after failed attempts",
    text: [
      "Sign-in to the Outbound BD admin is locked after too many failed attempts in the last hour.",
      "",
      `Locked at: ${dhakaTime(input.at)} (Dhaka)`,
      ...(input.lockedUntil ? [`Locked until: ${dhakaTime(input.lockedUntil)} (Dhaka)`] : []),
      `Last attempt from: ${where}`,
      `Last attempt device: ${describeUserAgent(input.userAgent)}`,
      "",
      "Nobody can sign in with the form until the lock ends, including you. If you need in sooner, set ADMIN_AUTH_MODE to both in Vercel and redeploy, then use the browser sign-in.",
    ].join("\n"),
  };
}

export async function sendAdminLoginAlert(input: AdminLoginAlertInput): Promise<AdminLoginAlertResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const to = getAdminAlertRecipient();
  if (!apiKey || !from || !to) return { ok: false, errorCode: "EMAIL_NOT_CONFIGURED" };

  const { subject, text } = buildAdminLoginAlert(input);
  try {
    const result = await new Resend(apiKey).emails.send(
      { from, to, subject, text },
      { idempotencyKey: `admin-login-alert-${input.kind}-${input.eventId}` },
    );
    return result.error ? { ok: false, errorCode: "PROVIDER_ERROR" } : { ok: true };
  } catch {
    return { ok: false, errorCode: "NETWORK_ERROR" };
  }
}
