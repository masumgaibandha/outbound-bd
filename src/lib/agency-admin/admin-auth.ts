import "server-only";

import { ADMIN_ACTOR_NAME, getCurrentAdminSession } from "@/lib/agency-admin/session";

/**
 * The one authorization check for every `/admin` (agency admin) page,
 * Server Action and route handler. Fully independent of the masterclass
 * admin (`src/lib/masterclass/admin-auth.ts`): own credentials, own code.
 *
 * Signed in means a valid sign-in session (`session.ts`), nothing else.
 * The old HTTP Basic Auth and `ADMIN_AUTH_MODE` are gone (Phase 1c): an
 * `Authorization` header is never read here.
 *
 * `src/proxy.ts` checks first, but only as a cheap pre-filter: a Server
 * Action's POST and a page's data must never depend on it, so this
 * re-derives everything from the request every time.
 *
 * There is no per-request rate limit here: only sign-in attempts are
 * limited (`login-throttle.ts`).
 */

export class UnauthorizedAgencyAdminError extends Error {
  constructor() {
    super("Admin authorization failed.");
    this.name = "UnauthorizedAgencyAdminError";
  }
}

export interface AgencyAdminIdentity {
  /** Recorded on timeline entries: always "Masum". */
  actor: string;
  /** The `adminsessions` id. */
  sessionId: string;
}

/** Who is signed in for this request, or `null`. Never throws for a bad or missing cookie. */
export async function getAgencyAdminIdentity(): Promise<AgencyAdminIdentity | null> {
  const session = await getCurrentAdminSession();
  return session ? { actor: ADMIN_ACTOR_NAME, sessionId: session.id } : null;
}

/**
 * The verified actor name, or throws `UnauthorizedAgencyAdminError` (never
 * returns `null`/`false`, so a caller can't skip the check by forgetting to
 * inspect a boolean). Fails closed when the sign-in env vars aren't set.
 */
export async function requireAgencyAdmin(): Promise<string> {
  const identity = await getAgencyAdminIdentity();
  if (!identity) throw new UnauthorizedAgencyAdminError();
  return identity.actor;
}
