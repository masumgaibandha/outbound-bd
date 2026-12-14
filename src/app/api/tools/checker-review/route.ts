import { NextResponse } from "next/server";

import { sendContactNotification } from "@/lib/contact-notification";
import {
  getBotSubmissionSkipReason,
  getClientIp,
  isRateLimited,
  logLeadSubmissionSkipped,
} from "@/lib/inquiry-submission";
import { recordFormLead } from "@/lib/lead-intake";
import { connectToDatabase } from "@/lib/mongoose";
import { checkerReviewSchema } from "@/lib/tools/checker-review-schema";

const ROUTE = "/api/tools/checker-review";

/**
 * The deliverability checker page's "free review" popup: email and domain.
 * Same protections and lead flow as the contact form (honeypot, fill-time
 * check, the shared per-IP limit, `recordFormLead()` with its merge into an
 * open lead), with source "checker-popup", then the same internal
 * notification email. No auto-reply: the review itself is the reply.
 *
 * The popup asks for no name, and `Inquiry.name` is required, so a new
 * lead is saved with the email address as its name. A merge into an
 * existing lead never touches its name.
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

  const parsed = checkerReviewSchema.safeParse(record);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return NextResponse.json({ ok: false, message: "Please fix the errors below.", fieldErrors }, { status: 400 });
  }

  const { domain } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  const ipAddress = getClientIp(request);
  let created: { id: string; submissionId: string; createdAt: Date };
  try {
    await connectToDatabase();
    if (await isRateLimited(ipAddress)) {
      return NextResponse.json({ ok: false, message: "Too many submissions. Please try again later." }, { status: 429 });
    }
    const result = await recordFormLead({
      source: "checker-popup",
      fields: { name: email, email, website: domain },
      ipAddress,
    });
    if (result.outcome === "duplicate") {
      logLeadSubmissionSkipped(ROUTE, "duplicate");
      return NextResponse.json({ ok: true }, { status: 201 });
    }
    created = result;
  } catch (error) {
    console.error(
      JSON.stringify({ event: "checker_review_failed", errorCode: error instanceof Error ? error.name : "UNKNOWN" }),
    );
    return NextResponse.json({ ok: false, message: "Something went wrong. Please try again shortly." }, { status: 500 });
  }

  // Best-effort and strictly after the lead is saved, like the contact form.
  const notification = await sendContactNotification({
    inquiryId: created.id,
    submissionId: created.submissionId,
    source: "checker-popup",
    name: email,
    email,
    website: domain,
    createdAt: created.createdAt,
  });
  if (!notification.ok) {
    console.error(
      JSON.stringify({ event: "contact_notification_failed", inquiryId: created.id, errorCode: notification.errorCode }),
    );
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
