import type { Mock } from "vitest";
import { vi } from "vitest";

/**
 * Shared request-header fakes for blog admin tests (actions and the upload
 * route) — same values as the leads/clients/payments action tests.
 */
export const ADMIN_USER = "qa-agency-admin";
export const ADMIN_PASSWORD = "qa-correct-horse-battery-staple";
const FORWARDED_HOST = "outbound-preview-abc123.vercel.app";
export const MATCHING_ORIGIN = `https://${FORWARDED_HOST}`;

export function basicAuthHeader(user: string, password: string): string {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
}

export function stubAgencyAdminEnv() {
  vi.stubEnv("AGENCY_ADMIN_USER", ADMIN_USER);
  vi.stubEnv("AGENCY_ADMIN_PASSWORD", ADMIN_PASSWORD);
  vi.stubEnv("AGENCY_ADMIN_RATE_LIMIT_SECRET", "qa-agency-rate-limit-secret");
}

export function mockAdminRequestHeaders(
  headersMock: Mock,
  opts: { authorization?: string | null; origin?: string | null; ip?: string } = {},
) {
  const {
    authorization = basicAuthHeader(ADMIN_USER, ADMIN_PASSWORD),
    origin = MATCHING_ORIGIN,
    ip = "203.0.113.9",
  } = opts;
  const map = new Map<string, string>();
  if (authorization !== null) map.set("authorization", authorization);
  if (origin !== null) map.set("origin", origin);
  map.set("sec-fetch-site", "same-origin");
  map.set("x-forwarded-host", FORWARDED_HOST);
  map.set("x-forwarded-proto", "https");
  map.set("x-forwarded-for", ip);
  headersMock.mockResolvedValue({ get: (key: string) => map.get(key.toLowerCase()) ?? null });
}
