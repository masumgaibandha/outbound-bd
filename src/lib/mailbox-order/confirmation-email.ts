import "server-only";

import { Resend } from "resend";

import { CONTACT_EMAIL } from "@/components/public/site-config";
import { getAutoReplyFromAddress } from "@/lib/agency-auto-reply";
import type { MailboxOrderTotals } from "@/lib/mailbox-order/pricing";
import type { MailboxOrderInput } from "@/lib/mailbox-order/schema";
import { SETUP_TIME_LINE } from "@/lib/mailbox-order/setup-time";
import { domainsLine, totalRows } from "@/lib/mailbox-order/summary";

/**
 * The customer's confirmation after a /cold-email-inboxes order request.
 * Plain text, sent from the same address as the agency auto-reply
 * (`AGENCY_AUTOREPLY_FROM`, with its default), replies going to
 * `CONTACT_EMAIL`. Same never-throws contract as the other emails: every
 * failure returns `{ ok: false, errorCode }` for a non-sensitive log line.
 * Keyed on the order reference, so a retry never sends a second copy.
 */

export type SendMailboxOrderConfirmationResult = { ok: true } | { ok: false; errorCode: string };

export interface MailboxOrderConfirmationInput {
  reference: string;
  order: MailboxOrderInput;
  totals: MailboxOrderTotals;
}

function firstName(name: string): string {
  const trimmed = name.trim();
  return trimmed.split(/\s+/)[0] || trimmed;
}

export function buildMailboxOrderConfirmation({ reference, order, totals }: MailboxOrderConfirmationInput): {
  subject: string;
  text: string;
} {
  const lines = [
    `Google Workspace inboxes: ${order.googleInboxes}`,
    `Microsoft 365 inboxes: ${order.microsoftInboxes}`,
    `Domains: ${domainsLine(order)}`,
    ...totalRows(totals).map((row) => `${row.label}: ${row.value}`),
  ];

  const text = [
    `Hi ${firstName(order.name)},`,
    "",
    "Thanks for your order request. Here is what you asked for:",
    "",
    ...lines.map((line) => `- ${line}`),
    "",
    `This is a request, not a payment. We'll review it and email you an invoice through Payoneer or Wise, usually within one business day. ${SETUP_TIME_LINE}`,
    "",
    `Your reference is ${reference}. Reply to this email if anything needs changing.`,
    "",
    "Abdullah Masum",
    "Founder, Outbound BD",
  ].join("\n");

  return { subject: `Your inbox order request ${reference}`, text };
}

export async function sendMailboxOrderConfirmation(
  input: MailboxOrderConfirmationInput,
): Promise<SendMailboxOrderConfirmationResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, errorCode: "EMAIL_NOT_CONFIGURED" };

  const { subject, text } = buildMailboxOrderConfirmation(input);
  const resend = new Resend(apiKey);
  try {
    const result = await resend.emails.send(
      { from: getAutoReplyFromAddress(), replyTo: CONTACT_EMAIL, to: input.order.email, subject, text },
      { idempotencyKey: `mailbox-order-confirmation-${input.reference}` },
    );
    if (result.error) return { ok: false, errorCode: "PROVIDER_ERROR" };
    return { ok: true };
  } catch {
    return { ok: false, errorCode: "NETWORK_ERROR" };
  }
}
