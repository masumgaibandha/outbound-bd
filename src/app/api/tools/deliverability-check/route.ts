import { NextResponse } from "next/server";

import { getClientIp } from "@/lib/inquiry-submission";
import { checkRateLimit } from "@/lib/masterclass/rate-limit";
import { runDeliverabilityCheck } from "@/lib/tools/deliverability/check";
import { normalizeDomainInput } from "@/lib/tools/domain-input";
import { getToolsRateLimitSecret } from "@/lib/tools/env";
import { findCachedCheck, saveCheck } from "@/lib/tools/tool-checks-repository";
import { recordToolCheck } from "@/lib/tools/tool-daily-counts";

/**
 * The free Email Deliverability Checker: checks one domain by DNS only and
 * returns the result with its id (for the PDF report). No signup. Limited
 * to 10 checks per 10 minutes per IP; the same domain checked again within
 * 10 minutes gets the stored result. Results are kept for 24 hours.
 *
 * Every check answered (a stored result too) adds one to today's counter
 * for the admin's Today page; the counter never blocks the answer.
 */

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: unknown, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, message: "Invalid request body." }, 400);
  }
  const domainInput = normalizeDomainInput((body as { domain?: unknown } | null)?.domain);
  if (!domainInput.ok) return json({ ok: false, message: domainInput.message }, 400);

  const secret = getToolsRateLimitSecret();
  if (!secret) {
    console.error(JSON.stringify({ event: "tool_check_unavailable", reason: "missing_rate_limit_secret" }));
    return json({ ok: false, message: "The checker is unavailable right now. Please try again later." }, 503);
  }

  try {
    const limit = await checkRateLimit({ scope: "tool-check-ip", subject: getClientIp(request), secret });
    if (!limit.allowed) {
      return json(
        { ok: false, message: "You've run a lot of checks. Please wait a few minutes and try again." },
        429,
        { "Retry-After": String(limit.retryAfterSeconds) },
      );
    }

    const cached = await findCachedCheck(domainInput.domain);
    if (cached) {
      await recordToolCheck("deliverability-checker");
      return json({ ok: true, resultId: cached.publicId, result: cached.result, cached: true }, 200);
    }

    const result = await runDeliverabilityCheck(domainInput.domain);
    const stored = await saveCheck(result);
    await recordToolCheck("deliverability-checker");
    return json({ ok: true, resultId: stored.publicId, result, cached: false }, 200);
  } catch (error) {
    console.error(
      JSON.stringify({ event: "tool_check_failed", errorCode: error instanceof Error ? error.name : "UNKNOWN" }),
    );
    return json({ ok: false, message: "Something went wrong. Please try again shortly." }, 500);
  }
}
