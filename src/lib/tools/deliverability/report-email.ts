import "server-only";

import { Resend } from "resend";

import { REPORT_BOOKING_URL, REPORT_CTA_LABEL, reportFileName } from "@/lib/tools/deliverability/report-pdf";
import { sectionStatusLabel, type DeliverabilityResult } from "@/lib/tools/deliverability/result";

/**
 * Emails the PDF report to the person who asked for it, from the same
 * sender as the agency auto-replies (`AGENCY_AUTOREPLY_FROM`, with the same
 * default). Plain text plus the PDF attached. Never throws: a failure is
 * returned so the caller can tell the visitor to try again (email is the
 * only way the report is delivered).
 */

const DEFAULT_FROM = "Masum from Outbound BD <masum@updates.outboundbd.com>";

export type SendReportEmailResult = { ok: true } | { ok: false; errorCode: string };

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

export function buildReportEmailText(name: string, result: DeliverabilityResult): string {
  const lines = result.sections.map((section) => `- ${section.name}: ${sectionStatusLabel(section)}. ${section.summary}`);
  return [
    `Hi ${firstName(name)},`,
    "",
    `Here is the email deliverability report for ${result.domain}. Your score is ${result.score === null ? "not available" : `${result.score}/100`}.`,
    "",
    ...lines,
    "",
    "The attached PDF explains how to fix each item, in plain English.",
    "",
    `${REPORT_CTA_LABEL}:`,
    REPORT_BOOKING_URL,
    "",
    "Masum",
    "Outbound BD",
  ].join("\n");
}

export async function sendDeliverabilityReportEmail({
  name,
  email,
  result,
  pdf,
}: {
  name: string;
  email: string;
  result: DeliverabilityResult;
  pdf: Buffer;
}): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, errorCode: "EMAIL_NOT_CONFIGURED" };

  const from = process.env.AGENCY_AUTOREPLY_FROM?.trim() || DEFAULT_FROM;
  const replyTo = process.env.RESEND_REPLY_TO_EMAIL?.trim() || from;

  try {
    const response = await new Resend(apiKey).emails.send({
      from,
      replyTo,
      to: email,
      subject: `Your email deliverability report for ${result.domain}`,
      text: buildReportEmailText(name, result),
      attachments: [{ filename: reportFileName(result.domain), content: pdf }],
    });
    if (response.error) return { ok: false, errorCode: response.error.name ?? "RESEND_ERROR" };
    return { ok: true };
  } catch (error) {
    return { ok: false, errorCode: error instanceof Error ? error.name : "UNKNOWN" };
  }
}
