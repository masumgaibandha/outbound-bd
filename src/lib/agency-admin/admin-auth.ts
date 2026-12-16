import "server-only";
import { headers } from "next/headers";

import { verifyBasicAuth } from "@/lib/agency-admin/basic-auth";
import { getAdminAuthMode, getAgencyAdminAuthEnv } from "@/lib/agency-admin/env";
import { ADMIN_ACTOR_NAME, getCurrentAdminSession } from "@/lib/agency-admin/session";

/**
 * The one authorization check for every `/admin` (agency admin) page,
 * Server Action and route handler. Fully independent of the masterclass
 * admin (`src/lib/masterclass/admin-auth.ts`): own credentials, own code.
 *
 * What counts as signed in follows `ADMIN_AUTH_MODE` (see `env.ts`):
 * - `basic` (unset): the request's `Authorization: Basic` header must match
 *   `AGENCY_ADMIN_USER`/`AGENCY_ADMIN_PASSWORD`, as before the sign-in page.
 * - `both`: a valid sign-in session, or those Basic credentials.
 * - `session`: a valid sign-in session only.
 *
 * `src/proxy.ts` checks first, but only as a cheap pre-filter: a Server
 * Action's POST and a page's data must never depend on it, so this
 * re-derives everything from the request every time.
 *
 * There is no per-request rate limit here any more: it used to count every
 * page load, action and export against 20 per 15 minutes and could lock out
 * normal heavy use. Only sign-in attempts are limited (`login-throttle.ts`);
 * wrong Basic credentials never get past the proxy.
 */

export class UnauthorizedAgencyAdminError extends Error {
  constructor() {
    super("Admin authorization failed.");
    this.name = "UnauthorizedAgencyAdminError";
  }
}

export interface AgencyAdminIdentity {
  /** Recorded on timeline entries: "Masum" for a session, the Basic username otherwise. */
  actor: string;
  via: "session" | "basic";
  /** The `adminsessions` id, for a session. */
  sessionId?: string;
}

/** Who is signed in for this request, or `null`. Never throws for bad credentials. */
export async function getAgencyAdminIdentity(): Promise<AgencyAdminIdentity | null> {
  const mode = getAdminAuthMode();

  if (mode !== "basic") {
    const session = await getCurrentAdminSession();
    if (session) return { actor: ADMIN_ACTOR_NAME, via: "session", sessionId: session.id };
  }

  if (mode !== "session") {
    const headerList = await headers();
    const user = verifyBasicAuth(headerList.get("authorization"), getAgencyAdminAuthEnv());
    if (user) return { actor: user, via: "basic" };
  }

  return null;
}

/**
 * The verified actor name, or throws `UnauthorizedAgencyAdminError` (never
 * returns `null`/`false`, so a caller can't skip the check by forgetting to
 * inspect a boolean). Fails closed when the credentials for the current mode
 * aren't configured.
 */
export async function requireAgencyAdmin(): Promise<string> {
  const identity = await getAgencyAdminIdentity();
  if (!identity) throw new UnauthorizedAgencyAdminError();
  return identity.actor;
}
