import "server-only";

import { isUsingCloudflareTestKeys } from "@/lib/masterclass/env";

/**
 * Server-only settings for the free tools (`/tools/*`). Read lazily, never
 * at import time, so a missing value only affects the tool routes.
 */

/** Only outside production: lets local dev and tests run without the real secret. */
const DEV_RATE_LIMIT_SECRET = "dev-only-tools-rate-limit-secret";

/**
 * `TOOLS_RATE_LIMIT_SECRET` keys the HMAC of every IP and email the tools'
 * rate limits store (the raw values are never stored). Required in
 * production: without it the tool routes answer 503 rather than run
 * unlimited.
 */
export function getToolsRateLimitSecret(): string | null {
  const secret = process.env.TOOLS_RATE_LIMIT_SECRET?.trim();
  if (secret) return secret;
  return process.env.NODE_ENV === "production" ? null : DEV_RATE_LIMIT_SECRET;
}

/**
 * Turnstile for the PDF report form: the same keys as the masterclass
 * (`TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`). `null` when
 * unset, or in production when either is one of Cloudflare's test keys,
 * so a misconfigured deploy refuses reports instead of accepting bots.
 */
export function getToolsTurnstileSecret(): string | null {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return null;
  if (process.env.NODE_ENV === "production" && isUsingCloudflareTestKeys()) return null;
  return secret;
}

/**
 * Blocklist providers are off unless their flag is the literal "true".
 * Most refuse queries that come through shared cloud resolvers, which is
 * why none is on by default.
 */
export function isBlocklistProviderEnabled(flag: string): boolean {
  return process.env[flag] === "true";
}
