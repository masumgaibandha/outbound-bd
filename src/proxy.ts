import { NextResponse, type NextRequest } from "next/server";

import { verifyBasicAuth } from "@/lib/agency-admin/basic-auth";
import { getAdminAuthMode, getAdminLoginEnv, getAgencyAdminAuthEnv } from "@/lib/agency-admin/env";
import {
  ADMIN_BROWSER_SIGN_IN_PATH,
  ADMIN_LOGIN_PATH,
  ADMIN_PATH_HEADER,
  adminLoginUrl,
} from "@/lib/agency-admin/safe-next";
import { adminSessionCookieName, verifySessionCookie } from "@/lib/agency-admin/session-cookie";
import { getAdminAuthEnv } from "@/lib/masterclass/env";
import { timingSafeStringEqual } from "@/lib/masterclass/timing-safe-equal";
import { AGENCY_REGION_COOKIE, regionFromCountryCode } from "@/lib/tracking/consent";

/*
 * The only proxy (formerly "middleware" — Next.js 16 renamed the file
 * convention; see node_modules/next/dist/docs/.../file-conventions/proxy.md)
 * in this project. It does three independent jobs, gated by three separate
 * `config.matcher` entries below:
 *
 * 1. HTTP Basic Auth for `/masterclass/admin/**` — unchanged from before
 *    this file grew more jobs (see `handleMasterclassAdminAuth` below,
 *    moved verbatim out of the old top-level `proxy()` body). This does NOT
 *    reintroduce the general agency dashboard/auth system that was
 *    deliberately removed — it protects only this one, small,
 *    masterclass-specific admin surface.
 *
 * 2. The agency admin at `/admin/**` (see `handleAgencyAdmin` below and
 *    CLAUDE.md's "Admin sign-in" note). Same category as job 1 (an
 *    internal staff tool, not a client-facing account/dashboard system),
 *    with its own credentials, completely independent from job 1. What it
 *    checks follows `ADMIN_AUTH_MODE`: unset is the original HTTP Basic
 *    Auth (`AGENCY_ADMIN_USER`/`AGENCY_ADMIN_PASSWORD`), unchanged; "both"
 *    and "session" check the signed sign-in cookie instead (and in "both",
 *    the Basic credentials too) and send signed-out page loads to
 *    `/admin/login?next=...`.
 *
 * 3. A first-party `obd_region` cookie ("eea" | "other") on every other
 *    public agency page (see `handleAgencyRegionCookie`), read by the
 *    client-side agency Meta Pixel consent gate
 *    (`src/components/public/tracking-gate.tsx`) to decide whether a
 *    visitor needs the UK/EU/EEA consent banner before the Pixel loads —
 *    without that gate ever calling `headers()`/`cookies()` from a Server
 *    Component, which would force the whole public site out of static
 *    generation. Deliberately just a cookie write: no redirect, no
 *    response-body change, so this runs in front of the cache rather than
 *    disabling it. `/masterclass/**` (the sales page included) and
 *    `/admin/**` are excluded from this job — masterclass has its own,
 *    separate, unconditional Meta Pixel
 *    (`src/components/masterclass/MetaPixel.tsx`), and `/admin` must never
 *    load the Pixel or a consent banner at all (it's a staff tool, not a
 *    tracked marketing page) — untouched by this file either way.
 *
 * IMPORTANT: jobs 1 and 2 are defense-in-depth, not the only authorization
 * layer. Next.js Server Actions are independently reachable endpoints —
 * every admin Server Action independently re-verifies the same credentials
 * via `requireMasterclassAdmin()` (`src/lib/masterclass/admin-auth.ts`) or
 * `requireAgencyAdmin()` (`src/lib/agency-admin/admin-auth.ts`), which are
 * the layers that actually gate any database mutation — not this file. Job
 * 1's logic was ported verbatim from the MasumDev masterclass source; job 2
 * mirrors its structure for the agency admin.
 */

function unauthorized(realm: string): NextResponse {
  return new NextResponse("Authentication required.", {
    status: 401,
    headers: { "WWW-Authenticate": `Basic realm="${realm}"` },
  });
}

function checkBasicAuth(
  request: NextRequest,
  expectedUser: string,
  expectedPassword: string,
  realm: string,
): NextResponse {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Basic ")) {
    return unauthorized(realm);
  }

  let decoded: string;
  try {
    decoded = Buffer.from(authHeader.slice("Basic ".length), "base64").toString("utf-8");
  } catch {
    return unauthorized(realm);
  }

  const separatorIndex = decoded.indexOf(":");
  if (separatorIndex === -1) return unauthorized(realm);

  const suppliedUser = decoded.slice(0, separatorIndex);
  const suppliedPassword = decoded.slice(separatorIndex + 1);

  if (
    !timingSafeStringEqual(suppliedUser, expectedUser) ||
    !timingSafeStringEqual(suppliedPassword, expectedPassword)
  ) {
    return unauthorized(realm);
  }

  return NextResponse.next();
}

function handleMasterclassAdminAuth(request: NextRequest): NextResponse {
  const adminAuthEnv = getAdminAuthEnv();
  if (!adminAuthEnv) {
    return unauthorized("Masterclass Admin");
  }
  return checkBasicAuth(request, adminAuthEnv.username, adminAuthEnv.password, "Masterclass Admin");
}

function handleAgencyAdminAuth(request: NextRequest): NextResponse {
  const adminAuthEnv = getAgencyAdminAuthEnv();
  if (!adminAuthEnv) {
    return unauthorized("Agency Admin");
  }
  return checkBasicAuth(request, adminAuthEnv.username, adminAuthEnv.password, "Agency Admin");
}

function hasValidAdminSessionCookie(request: NextRequest): boolean {
  const loginEnv = getAdminLoginEnv();
  if (!loginEnv) return false;
  return verifySessionCookie(request.cookies.get(adminSessionCookieName())?.value, loginEnv.sessionSecret) !== null;
}

/** The request's own path (minus Next's `_rsc` cache-buster), for `?next=`. */
function adminRequestPath(request: NextRequest): string {
  const url = request.nextUrl.clone();
  url.searchParams.delete("_rsc");
  return `${url.pathname}${url.search}`;
}

/**
 * Job 2. Basic mode is the original check, untouched. With the sign-in page
 * on, this is a cheap pre-filter only (a signed, unexpired cookie, checked
 * without a database read); every page, action and route handler checks the
 * session record itself. So:
 * - the sign-in page and the browser sign-in route always pass;
 * - a valid cookie (or, in "both", valid Basic credentials) passes;
 * - any other method than GET/HEAD passes, so a Server Action or upload can
 *   answer "session ended" itself and the page can show the sign-in dialog
 *   in place instead of losing what was typed;
 * - any other GET/HEAD is redirected to `/admin/login?next=<path>`.
 * Every request it lets through carries `ADMIN_PATH_HEADER` for that `next`.
 */
function handleAgencyAdmin(request: NextRequest): NextResponse {
  const mode = getAdminAuthMode();
  if (mode === "basic") return handleAgencyAdminAuth(request);

  const path = adminRequestPath(request);
  const pass = () => {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(ADMIN_PATH_HEADER, path);
    return NextResponse.next({ request: { headers: requestHeaders } });
  };

  const { pathname } = request.nextUrl;
  if (pathname === ADMIN_LOGIN_PATH || pathname === ADMIN_BROWSER_SIGN_IN_PATH) return pass();
  if (hasValidAdminSessionCookie(request)) return pass();
  if (mode === "both" && verifyBasicAuth(request.headers.get("authorization"), getAgencyAdminAuthEnv())) {
    return pass();
  }
  if (request.method !== "GET" && request.method !== "HEAD") return pass();

  return NextResponse.redirect(new URL(adminLoginUrl(path), request.url));
}

const REGION_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

/** Only writes `Set-Cookie` when the region actually changed (or was never set) — every other request is a pure passthrough, so a cached static page's response is left otherwise untouched. */
function handleAgencyRegionCookie(request: NextRequest): NextResponse {
  const region = regionFromCountryCode(request.headers.get("x-vercel-ip-country"));
  const existing = request.cookies.get(AGENCY_REGION_COOKIE)?.value;

  if (existing === region) {
    return NextResponse.next();
  }

  const response = NextResponse.next();
  response.cookies.set(AGENCY_REGION_COOKIE, region, {
    maxAge: REGION_COOKIE_MAX_AGE_SECONDS,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export function proxy(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname.startsWith("/masterclass/admin")) {
    return handleMasterclassAdminAuth(request);
  }
  if (request.nextUrl.pathname.startsWith("/admin")) {
    return handleAgencyAdmin(request);
  }
  return handleAgencyRegionCookie(request);
}

export const config = {
  matcher: [
    "/masterclass/admin/:path*",
    "/admin/:path*",
    // Every public agency page except API routes, Next's own static/image
    // assets, the masterclass tree and /admin (job 3 is agency-marketing-page-only
    // — see doc comment above), well-known static metadata files, and the
    // blog's RSS feed (a Set-Cookie there would stop the CDN caching it).
    "/((?!api|_next/static|_next/image|masterclass|admin|favicon.ico|sitemap.xml|robots.txt|blog/rss.xml).*)",
  ],
};
