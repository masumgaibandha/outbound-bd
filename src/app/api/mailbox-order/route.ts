import { NextResponse } from "next/server";

import { sendContactNotification } from "@/lib/contact-notification";
import {
  getBotSubmissionSkipReason,
  getClientIp,
  isRateLimited,
  logLeadSubmissionSkipped,
} from "@/lib/inquiry-submission";
import { recordMailboxOrderLead } from "@/lib/lead-intake";
import { sendMailboxOrderConfirmation } from "@/lib/mailbox-order/confirmation-email";
import { mailboxOrderTotals } from "@/lib/mailbox-order/pricing";
import { newMailboxOrderReference } from "@/lib/mailbox-order/reference";
import { mailboxOrderSchema } from "@/lib/mailbox-order/schema";
import { orderActivityDetails, orderRows } from "@/lib/mailbox-order/summary";
import { connectToDatabase } from "@/lib/mongoose";
import { getSiteContent } from "@/lib/site-content/get-site-content";

const ROUTE = "/api/mailbox-order";

/**
 * An order request from /cold-email-inboxes. Same protections as the other
 * public forms (honeypot, fill-time check, the shared per-IP limit). No
 * payment: the order becomes a CRM lead with a "mailbox-order" timeline
 * entry (see `recordMailboxOrderLead()`), then staff send an invoice by hand.
 *
 * Prices come from the `infrastructure` content block, read here on the
 * server. The browser's own totals are never trusted: the order is checked
 * and priced again with these prices, and those are the ones saved on the
 * timeline entry and sent in both emails.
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

  const prices = await getSiteContent("infrastructure");
  const parsed = mailboxOrderSchema(prices).safeParse(record);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return NextResponse.json({ ok: false, message: "Please fix the errors below.", fieldErrors }, { status: 400 });
  }
  // Lowercased like the stored lead, so both emails use the same address.
  const order = { ...parsed.data, email: parsed.data.email.toLowerCase() };
  const totals = mailboxOrderTotals(
    {
      googleInboxes: order.googleInboxes,
      microsoftInboxes: order.microsoftInboxes,
      domainChoice: order.domainChoice,
      domainCount: order.domainCount,
      ownDomainCount: order.ownDomains.length,
    },
    prices,
  );

  const ipAddress = getClientIp(request);
  const reference = newMailboxOrderReference();
  let saved: { id: string; createdAt: Date };
  try {
    await connectToDatabase();
    if (await isRateLimited(ipAddress)) {
      return NextResponse.json({ ok: false, message: "Too many submissions. Please try again later." }, { status: 429 });
    }
    const result = await recordMailboxOrderLead({
      name: order.name,
      email: order.email,
      company: order.company,
      website: order.website,
      reference,
      details: orderActivityDetails(reference, order, totals, prices),
      ipAddress,
    });
    if (result.outcome === "duplicate") {
      logLeadSubmissionSkipped(ROUTE, "duplicate");
      return NextResponse.json({ ok: true, reference: result.reference }, { status: 201 });
    }
    saved = result;
  } catch (error) {
    console.error(
      JSON.stringify({ event: "mailbox_order_failed", errorCode: error instanceof Error ? error.name : "UNKNOWN" }),
    );
    return NextResponse.json({ ok: false, message: "Something went wrong. Please try again shortly." }, { status: 500 });
  }

  // Both emails are best-effort and strictly after the order is saved.
  const notification = await sendContactNotification({
    inquiryId: saved.id,
    submissionId: reference,
    source: "mailbox-order",
    name: order.name,
    email: order.email,
    company: order.company,
    website: order.website,
    createdAt: new Date(),
    order: { reference, totalInboxes: totals.totalInboxes, rows: orderRows(reference, order, totals) },
  });
  if (!notification.ok) {
    console.error(
      JSON.stringify({ event: "contact_notification_failed", inquiryId: saved.id, errorCode: notification.errorCode }),
    );
  }

  const confirmation = await sendMailboxOrderConfirmation({ reference, order, totals });
  if (!confirmation.ok) {
    console.error(
      JSON.stringify({ event: "mailbox_order_confirmation_failed", inquiryId: saved.id, errorCode: confirmation.errorCode }),
    );
  }

  return NextResponse.json({ ok: true, reference }, { status: 201 });
}
