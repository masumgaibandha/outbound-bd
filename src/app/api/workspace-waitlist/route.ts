import { NextResponse } from "next/server";

import {
  getBotSubmissionSkipReason,
  getClientIp,
  isRateLimited,
  logLeadSubmissionSkipped,
} from "@/lib/inquiry-submission";
import { recordWaitlistLead } from "@/lib/lead-intake";
import { connectToDatabase } from "@/lib/mongoose";
import { workspaceWaitlistSchema } from "@/lib/workspace-waitlist-schema";

const ROUTE = "/api/workspace-waitlist";

/**
 * "Join the waitlist" for the sending workspace add-on. Same protections as
 * the other public forms (honeypot, fill-time check, the shared per-IP
 * limit); the signup becomes a CRM lead tagged `workspace-waitlist` with a
 * "waitlist-joined" activity (see `recordWaitlistLead()`). No emails are
 * sent from here.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request body." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ ok: false, message: "Invalid request body." }, { status: 400 });
  }
  const record = body as Record<string, unknown>;

  const botSkipReason = getBotSubmissionSkipReason(record);
  if (botSkipReason) {
    logLeadSubmissionSkipped(ROUTE, botSkipReason);
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const parsed = workspaceWaitlistSchema.safeParse(record);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return NextResponse.json({ ok: false, message: "Please fix the errors below.", fieldErrors }, { status: 400 });
  }

  const ipAddress = getClientIp(request);
  try {
    await connectToDatabase();
    if (await isRateLimited(ipAddress)) {
      return NextResponse.json({ ok: false, message: "Too many submissions. Please try again later." }, { status: 429 });
    }
    const result = await recordWaitlistLead({ ...parsed.data, ipAddress });
    if (result.outcome === "duplicate") logLeadSubmissionSkipped(ROUTE, "duplicate");
  } catch (error) {
    console.error(
      JSON.stringify({ event: "workspace_waitlist_failed", errorCode: error instanceof Error ? error.name : "UNKNOWN" }),
    );
    return NextResponse.json({ ok: false, message: "Something went wrong. Please try again shortly." }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
