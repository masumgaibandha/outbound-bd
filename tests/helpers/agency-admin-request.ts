import type { Mock } from "vitest";

/**
 * Shared request fakes for `/admin` action, route and layout tests.
 *
 * The admin's only sign-in is a session (`src/lib/agency-admin/session.ts`),
 * which has its own tests with real cookies and records
 * (`tests/lib/agency-admin-session-auth.test.ts`). Everywhere else a test
 * swaps in this fake session module, so `signedIn` decides whether the
 * request has a valid session:
 *
 *   vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
 *     (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
 *   );
 */

/** What every activity written while signed in records as its actor. */
export const ADMIN_ACTOR = "Masum";
const FORWARDED_HOST = "outbound-preview-abc123.vercel.app";
export const MATCHING_ORIGIN = `https://${FORWARDED_HOST}`;

/** Flipped by `mockAdminRequestHeaders()`; read by the fake `getCurrentAdminSession()`. */
export const adminSession = { signedIn: true };

export const FAKE_ADMIN_SESSION = {
  id: "64b000000000000000000001",
  persistent: false,
  createdAt: new Date("2026-12-01T00:00:00Z"),
  expiresAt: new Date("2099-01-01T00:00:00Z"),
};

export async function withFakeAdminSession(importOriginal: () => Promise<unknown>) {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    getCurrentAdminSession: async () => (adminSession.signedIn ? FAKE_ADMIN_SESSION : null),
  };
}

export function mockAdminRequestHeaders(
  headersMock: Mock,
  opts: { signedIn?: boolean; origin?: string | null; ip?: string } = {},
) {
  const { signedIn = true, origin = MATCHING_ORIGIN, ip = "203.0.113.9" } = opts;
  adminSession.signedIn = signedIn;
  const map = new Map<string, string>();
  if (origin !== null) map.set("origin", origin);
  map.set("sec-fetch-site", "same-origin");
  map.set("x-forwarded-host", FORWARDED_HOST);
  map.set("x-forwarded-proto", "https");
  map.set("x-forwarded-for", ip);
  headersMock.mockResolvedValue({ get: (key: string) => map.get(key.toLowerCase()) ?? null });
}
