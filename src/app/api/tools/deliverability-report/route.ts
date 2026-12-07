import { NextResponse } from "next/server";

import { TOOL_LABELS } from "@/lib/agency-admin/labels";
import { getClientIp } from "@/lib/inquiry-submission";
import { recordToolReportLead } from "@/lib/lead-intake";
import { checkRateLimit } from "@/lib/masterclass/rate-limit";
import { getAllowedTurnstileHostnames, validateTurnstileToken } from "@/lib/masterclass/turnstile";
import { connectToDatabase } from "@/lib/mongoose";
import { sendDeliverabilityReportEmail } from "@/lib/tools/deliverability/report-email";
import { renderDeliverabilityReportPdf } from "@/lib/tools/deliverability/report-pdf";
import { REPORT_TURNSTILE_ACTION, reportRequestSchema } from "@/lib/tools/deliverability/report-request-schema";
import { getToolsRateLimitSecret, getToolsTurnstileSecret } from "@/lib/tools/env";
import { ensureDownloadToken, findCheckByPublicId } from "@/lib/tools/tool-checks-repository";

/**
 * "Get the full PDF report": name, email, Turnstile and an optional,
 * separate marketing consent box. Builds the PDF from the stored result
 * (never a new check), emails it, records the request in the CRM (see
 * `recordToolReportLead()`) and returns a download link. At most 3 reports
 * per hour per email.
 */

const TOOL = "deliverability-checker";
const NO_STORE = { "Cache-Control": "no-store" };

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, message: "Invalid request body." }, 400);
  }
  if (typeof body !== "object" || body === null) return json({ ok: false, message: "Invalid request body." }, 400);
  const record = body as Record<string, unknown>;

  const parsed = reportRequestSchema.safeParse(record);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return json({ ok: false, message: "Please fix the errors below.", fieldErrors }, 400);
  }
  const { resultId, name, marketingConsent } = parsed.data;
  const email = parsed.data.email.trim().toLowerCase();

  const rateLimitSecret = getToolsRateLimitSecret();
  const turnstileSecret = getToolsTurnstileSecret();
  if (!rateLimitSecret || !turnstileSecret) {
    console.error(JSON.stringify({ event: "tool_report_unavailable", missing: !rateLimitSecret ? "rate_limit_secret" : "turnstile" }));
    return json({ ok: false, message: "Reports are unavailable right now. Please try again later." }, 503);
  }

  const token = typeof record.turnstileToken === "string" ? record.turnstileToken : "";
  if (!token) return json({ ok: false, message: "Please complete the security check." }, 400);
  const ipAddress = getClientIp(request);
  const verification = await validateTurnstileToken({
    token,
    remoteIp: ipAddress === "unknown" ? null : ipAddress,
    secretKey: turnstileSecret,
    allowedHostnames: getAllowedTurnstileHostnames(),
    expectedAction: REPORT_TURNSTILE_ACTION,
  });
  if (!verification.ok) {
    return json(
      {
        ok: false,
        message:
          verification.reason === "VERIFICATION_UNAVAILABLE"
            ? "We couldn't run the security check. Please try again."
            : "The security check failed. Please try again.",
      },
      verification.reason === "VERIFICATION_UNAVAILABLE" ? 503 : 400,
    );
  }

  let downloadToken: string | null;
  let pdf: Buffer;
  let stored: NonNullable<Awaited<ReturnType<typeof findCheckByPublicId>>>;
  try {
    await connectToDatabase();
    const limit = await checkRateLimit({ scope: "tool-report-email", subject: email, secret: rateLimitSecret });
    if (!limit.allowed) {
      return json({ ok: false, message: "You've requested a lot of reports for this email. Please try again in an hour." }, 429);
    }

    const found = await findCheckByPublicId(resultId);
    if (!found) return json({ ok: false, message: "This result has expired. Run the check again." }, 404);
    stored = found;

    downloadToken = await ensureDownloadToken(resultId);
    const result = stored.result;
    await recordToolReportLead({
      name,
      email,
      tool: TOOL,
      toolName: TOOL_LABELS[TOOL],
      toolResultId: resultId,
      domain: result.domain,
      scoreLabel: result.score === null ? "not scored" : `${result.score}/100`,
      marketingConsent,
      ipAddress,
    });
    pdf = await renderDeliverabilityReportPdf({ result, name });
  } catch (error) {
    console.error(
      JSON.stringify({ event: "tool_report_failed", errorCode: error instanceof Error ? error.name : "UNKNOWN" }),
    );
    return json({ ok: false, message: "Something went wrong. Please try again shortly." }, 500);
  }

  const emailResult = await sendDeliverabilityReportEmail({ name, email, result: stored.result, pdf });
  if (!emailResult.ok) {
    // Non-sensitive: never the name or email.
    console.error(JSON.stringify({ event: "tool_report_email_failed", errorCode: emailResult.errorCode }));
  }

  const params = new URLSearchParams({ id: resultId, token: downloadToken ?? "" });
  return json(
    {
      ok: true,
      emailed: emailResult.ok,
      downloadUrl: `/api/tools/deliverability-report/download?${params.toString()}`,
    },
    200,
  );
}
