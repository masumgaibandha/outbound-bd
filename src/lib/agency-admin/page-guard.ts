import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAgencyAdminIdentity, type AgencyAdminIdentity } from "@/lib/agency-admin/admin-auth";
import { ADMIN_PATH_HEADER, adminLoginUrl } from "@/lib/agency-admin/safe-next";

/**
 * The first line of every page under `src/app/admin/(panel)`. A layout
 * check alone is not enough in the App Router: layouts don't re-render on
 * client navigation, and a layout that hides its children doesn't stop
 * the page from running. `tests/routes/agency-admin-page-guard.test.ts`
 * fails if a page leaves this out.
 *
 * Signed out, it redirects to `/admin/login?next=<this page>`; the path
 * comes from the header `src/proxy.ts` sets (absent in basic mode, where
 * the proxy's own Basic Auth challenge runs first and `next` is `/admin`).
 */
export async function requireAdminPage(): Promise<AgencyAdminIdentity> {
  const identity = await getAgencyAdminIdentity();
  if (identity) return identity;
  const headerList = await headers();
  redirect(adminLoginUrl(headerList.get(ADMIN_PATH_HEADER)));
}
