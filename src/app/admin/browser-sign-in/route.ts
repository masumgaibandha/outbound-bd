import { NextResponse } from "next/server";

import { verifyBasicAuth } from "@/lib/agency-admin/basic-auth";
import { getAdminAuthMode, getAgencyAdminAuthEnv } from "@/lib/agency-admin/env";
import { safeAdminNext } from "@/lib/agency-admin/safe-next";

/**
 * "Use browser sign-in" on `/admin/login`, in `ADMIN_AUTH_MODE=both` only:
 * the old HTTP Basic Auth prompt, kept as a way in while the new sign-in
 * is being tried. The browser then sends those credentials with every
 * `/admin` request, which `src/proxy.ts` and `requireAgencyAdmin()` accept
 * in both mode. 404 in any other mode.
 */
export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  if (getAdminAuthMode() !== "both") return new NextResponse("Not found.", { status: 404 });

  const user = verifyBasicAuth(request.headers.get("authorization"), getAgencyAdminAuthEnv());
  if (user) {
    const next = safeAdminNext(new URL(request.url).searchParams.get("next"));
    return NextResponse.redirect(new URL(next, request.url), 303);
  }

  return new NextResponse("Authentication required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Agency Admin"' },
  });
}
