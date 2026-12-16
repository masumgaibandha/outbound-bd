import { NextRequest } from "next/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as browserSignIn } from "@/app/admin/browser-sign-in/route";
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

function stubMode(mode: string) {
  vi.stubEnv("ADMIN_AUTH_MODE", mode);
  vi.stubEnv("ADMIN_EMAIL", "masum@example.com");
  vi.stubEnv("ADMIN_PASSWORD_HASH", passwordHash);
  vi.stubEnv("ADMIN_SESSION_SECRET", SECRET);
  vi.stubEnv("AGENCY_ADMIN_USER", "agency-admin");
  vi.stubEnv("AGENCY_ADMIN_PASSWORD", "correct-horse-battery-staple");
}

/** NextResponse.next() with request headers set carries them as x-middleware-request-* headers. */
function forwardedPath(response: Response): string | null {
  return response.headers.get(`x-middleware-request-${ADMIN_PATH_HEADER}`);
}

beforeAll(async () => {
  passwordHash = await hashPassword("correct horse battery staple", { N: 1024, r: 8, p: 1 });
});

beforeEach(() => {
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy, ADMIN_AUTH_MODE unset: the original Basic Auth, untouched", () => {
  it("challenges /admin and /admin/login with Basic Auth, even with a valid session cookie", () => {
    stubMode("");
    for (const path of ["/admin", "/admin/leads", "/admin/login"]) {
      const response = proxy(request(path, { cookie: validCookie() }));
      expect(response.status).toBe(401);
      expect(response.headers.get("WWW-Authenticate")).toBe('Basic realm="Agency Admin"');
    }
  });

  it("lets the Basic credentials through without any extra header", () => {
    stubMode("");
    const response = proxy(request("/admin/leads", { headers: { authorization: BASIC } }));
    expect(response.status).toBe(200);
    expect(forwardedPath(response)).toBeNull();
  });
});

describe("proxy, ADMIN_AUTH_MODE=both", () => {
  it("sends a signed-out page load to the sign-in page with next, never a Basic challenge", () => {
    stubMode("both");
    const response = proxy(request("/admin/leads/abc?status=NEW&_rsc=1x2"));
    expect(response.status).toBe(307);
    expect(response.headers.get("WWW-Authenticate")).toBeNull();
    expect(response.headers.get("location")).toBe(
      "https://outboundbd.com/admin/login?next=%2Fadmin%2Fleads%2Fabc%3Fstatus%3DNEW",
    );
  });

  it("sends /admin to the plain sign-in page", () => {
    stubMode("both");
    expect(proxy(request("/admin")).headers.get("location")).toBe("https://outboundbd.com/admin/login");
  });

  it("passes a valid session cookie or the Basic credentials, with the path header", () => {
    stubMode("both");
    const withCookie = proxy(request("/admin/leads?page=2", { cookie: validCookie() }));
    expect(withCookie.status).toBe(200);
    expect(forwardedPath(withCookie)).toBe("/admin/leads?page=2");

    const withBasic = proxy(request("/admin/leads", { headers: { authorization: BASIC } }));
    expect(withBasic.status).toBe(200);
  });

  it("always lets the sign-in page and the browser sign-in route through", () => {
    stubMode("both");
    expect(proxy(request("/admin/login")).status).toBe(200);
    expect(proxy(request("/admin/browser-sign-in")).status).toBe(200);
  });

  it("lets POSTs through for the action or route to answer itself", () => {
    stubMode("both");
    const response = proxy(request("/admin/leads/abc", { method: "POST", headers: { "next-action": "abc123" } }));
    expect(response.status).toBe(200);
  });
});

describe("proxy, ADMIN_AUTH_MODE=session", () => {
  it("refuses the Basic credentials, and a forged, expired or foreign-secret cookie", () => {
    stubMode("session");
    const redirectsToLogin = (response: Response) =>
      response.status === 307 && response.headers.get("location")?.startsWith("https://outboundbd.com/admin/login");

    expect(redirectsToLogin(proxy(request("/admin/leads", { headers: { authorization: BASIC } })))).toBe(true);
    expect(redirectsToLogin(proxy(request("/admin/leads", { cookie: `${validCookie()}x` })))).toBe(true);
    expect(redirectsToLogin(proxy(request("/admin/leads", { cookie: validCookie(Date.now() - 1) })))).toBe(true);
    const foreign = signSessionCookie("A".repeat(43), Date.now() + 60_000, `${SECRET}-other`);
    expect(redirectsToLogin(proxy(request("/admin/leads", { cookie: foreign })))).toBe(true);
    expect(proxy(request("/admin/leads", { cookie: validCookie() })).status).toBe(200);
  });

  it("refuses every cookie when the sign-in env vars are missing", () => {
    stubMode("session");
    vi.stubEnv("ADMIN_SESSION_SECRET", "");
    expect(proxy(request("/admin/leads", { cookie: validCookie() })).status).toBe(307);
  });

  it("leaves the masterclass admin on its own Basic Auth", () => {
    stubMode("session");
    const response = proxy(request("/masterclass/admin/orders", { cookie: validCookie() }));
    expect(response.status).toBe(401);
  });
});

describe("/admin/browser-sign-in", () => {
  it("is a 404 unless ADMIN_AUTH_MODE is both", () => {
    stubMode("");
    expect(browserSignIn(new Request("https://outboundbd.com/admin/browser-sign-in")).status).toBe(404);
    stubMode("session");
    expect(browserSignIn(new Request("https://outboundbd.com/admin/browser-sign-in")).status).toBe(404);
  });

  it("asks for the browser's Basic sign-in, then goes to a safe next", () => {
    stubMode("both");
    const challenge = browserSignIn(new Request("https://outboundbd.com/admin/browser-sign-in"));
    expect(challenge.status).toBe(401);
    expect(challenge.headers.get("WWW-Authenticate")).toBe('Basic realm="Agency Admin"');

    const signedIn = browserSignIn(
      new Request("https://outboundbd.com/admin/browser-sign-in?next=%2Fadmin%2Fpayments", {
        headers: { authorization: BASIC },
      }),
    );
    expect(signedIn.status).toBe(303);
    expect(signedIn.headers.get("location")).toBe("https://outboundbd.com/admin/payments");

    const offSite = browserSignIn(
      new Request("https://outboundbd.com/admin/browser-sign-in?next=https%3A%2F%2Fevil.example.com", {
        headers: { authorization: BASIC },
      }),
    );
    expect(offSite.headers.get("location")).toBe("https://outboundbd.com/admin");
  });
});
