import { NextResponse } from "next/server";

import { UnauthorizedAgencyAdminError, requireAgencyAdmin } from "@/lib/agency-admin/admin-auth";
import { normalizeSearchQuery, searchAdmin } from "@/lib/agency-admin/search";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * The admin's global search, for the Ctrl+K / Cmd+K palette: `?q=` (2 to
 * 100 characters) returns a few leads, clients, inbox orders and blog
 * posts as JSON. Signed-in admins only: re-checks the session itself
 * (never trusting `proxy.ts`), and is never cached.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    await requireAgencyAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedAgencyAdminError) {
      return NextResponse.json({ error: "Not authorized." }, { status: 401, headers: NO_STORE });
    }
    throw error;
  }

  const q = normalizeSearchQuery(new URL(request.url).searchParams.get("q"));
  if (!q) return NextResponse.json({ groups: [] }, { headers: NO_STORE });

  const groups = await searchAdmin(q);
  return NextResponse.json({ groups }, { headers: NO_STORE });
}
