import { NextRequest } from "next/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { hashPassword } from "@/lib/agency-admin/password";
import { ADMIN_PATH_HEADER } from "@/lib/agency-admin/safe-next";
import { adminSessionCookieName, signSessionCookie } from "@/lib/agency-admin/session-cookie";
import { proxy } from "@/proxy";

const SECRET = "session-secret-for-tests-0123456789abcdef";
const BASIC = `Basic ${Buffer.from("agency-admin:correct-horse-battery-staple").toString("base64")}`;
let passwordHash = "";

function request(path: string, init: { method?: string; headers?: Record<string, string>; cookie?: string } = {}) {
  const headers: Record<string, string> = { ...init.headers };
  if (init.cookie) headers.cookie = `${adminSessionCookieName()}=${init.cookie}`;
  return new NextRequest(`https://outboundbd.com${path}`, { method: init.method ?? "GET", headers });
}

function validCookie(expiresAtMs = Date.now() + 60_000): string {
  return signSessionCookie("A".repeat(43), expiresAtMs, SECRET);
}

function stubLoginEnv() {
  vi.stubEnv("ADMIN_EMAIL", "masum@example.com");
  vi.stubEnv("ADMIN_PASSWORD_HASH", passwordHash);
  vi.stubEnv("ADMIN_SESSION_SECRET", SECRET);
}

/** The removed Basic Auth's old settings, to prove nothing reads them any more. */
function stubRetiredBasicAuthEnv(mode: string) {
  vi.stubEnv("ADMIN_AUTH_MODE", mode);
  vi.stubEnv("AGENCY_ADMIN_USER", "agency-admin");
  vi.stubEnv("AGENCY_ADMIN_PASSWORD", "correct-horse-battery-staple");
}

/** NextResponse.next() with request headers set carries them as x-middleware-request-* headers. */
function forwardedPath(response: Response): string | null {
  return response.headers.get(`x-middleware-request-${ADMIN_PATH_HEADER}`);
}

const redirectsToLogin = (response: Response) =>
  response.status === 307 && response.headers.get("location")?.startsWith("https://outboundbd.com/admin/login") === true;

beforeAll(async () => {
  passwordHash = await hashPassword("correct horse battery staple", { N: 1024, r: 8, p: 1 });
});

beforeEach(() => {
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy for /admin: the sign-in session only", () => {
  it("sends a signed-out page load to the sign-in page with next, never a Basic challenge", () => {
    stubLoginEnv();
    const response = proxy(request("/admin/leads/abc?status=NEW&_rsc=1x2"));
    expect(response.status).toBe(307);
    expect(response.headers.get("WWW-Authenticate")).toBeNull();
    expect(response.headers.get("location")).toBe(
      "https://outboundbd.com/admin/login?next=%2Fadmin%2Fleads%2Fabc%3Fstatus%3DNEW",
    );
  });

  it("sends /admin to the plain sign-in page", () => {
    stubLoginEnv();
    expect(proxy(request("/admin")).headers.get("location")).toBe("https://outboundbd.com/admin/login");
  });

  it("passes a valid session cookie, with the path header", () => {
    stubLoginEnv();
    const withCookie = proxy(request("/admin/leads?page=2", { cookie: validCookie() }));
    expect(withCookie.status).toBe(200);
    expect(forwardedPath(withCookie)).toBe("/admin/leads?page=2");
  });

  it("always lets the sign-in page through", () => {
    stubLoginEnv();
    expect(proxy(request("/admin/login")).status).toBe(200);
  });

  it("lets POSTs through for the action or route to answer itself", () => {
    stubLoginEnv();
    const response = proxy(request("/admin/leads/abc", { method: "POST", headers: { "next-action": "abc123" } }));
    expect(response.status).toBe(200);
  });

  it("refuses a forged, expired or foreign-secret cookie", () => {
    stubLoginEnv();
    expect(redirectsToLogin(proxy(request("/admin/leads", { cookie: `${validCookie()}x` })))).toBe(true);
    expect(redirectsToLogin(proxy(request("/admin/leads", { cookie: validCookie(Date.now() - 1) })))).toBe(true);
    const foreign = signSessionCookie("A".repeat(43), Date.now() + 60_000, `${SECRET}-other`);
    expect(redirectsToLogin(proxy(request("/admin/leads", { cookie: foreign })))).toBe(true);
  });

  it.each(["basic", "both", "session", ""])(
    "ignores the old Basic credentials with ADMIN_AUTH_MODE=%j still set",
    (mode) => {
      stubLoginEnv();
      stubRetiredBasicAuthEnv(mode);
      const response = proxy(request("/admin/leads", { headers: { authorization: BASIC } }));
      expect(redirectsToLogin(response)).toBe(true);
      expect(response.headers.get("WWW-Authenticate")).toBeNull();
      expect(proxy(request("/admin/leads", { cookie: validCookie() })).status).toBe(200);
    },
  );

  it("has no browser sign-in route any more: it is just another signed-out page", () => {
    stubLoginEnv();
    expect(redirectsToLogin(proxy(request("/admin/browser-sign-in", { headers: { authorization: BASIC } })))).toBe(true);
  });

  it("refuses every cookie when the sign-in env vars are missing", () => {
    stubLoginEnv();
    vi.stubEnv("ADMIN_SESSION_SECRET", "");
    expect(proxy(request("/admin/leads", { cookie: validCookie() })).status).toBe(307);
  });

  it("leaves the masterclass admin on its own Basic Auth", () => {
    stubLoginEnv();
    const response = proxy(request("/masterclass/admin/orders", { cookie: validCookie() }));
    expect(response.status).toBe(401);
  });
});
