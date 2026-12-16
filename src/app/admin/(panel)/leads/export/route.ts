import { NextResponse } from "next/server";

import { UnauthorizedAgencyAdminError, requireAgencyAdmin } from "@/lib/agency-admin/admin-auth";
import { buildLeadsCsv, buildLeadsCsvFilename } from "@/lib/agency-admin/csv";
import { listAllFilteredLeads, listLeadsByIds } from "@/lib/agency-admin/leads-repository";
import { leadIdListSchema, parseLeadFilters } from "@/lib/agency-admin/validation";

/**
 * Exports every row matching the current filters (not just the current
 * page) — same filter parsing as `/admin/leads`'s list page, so "download
 * CSV" always matches what the operator is looking at. With `ids` (the
 * table's "Export selected"), exports exactly those leads instead.
 * Re-checks `requireAgencyAdmin()` itself, same belt-and-suspenders
 * contract as every other agency admin mutation/read (see
 * `leads/actions.ts`).
 */
export async function GET(request: Request): Promise<Response> {
  try {
    await requireAgencyAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedAgencyAdminError) {
      return new NextResponse("Not authorized.", { status: 401 });
    }
    throw error;
  }

  const url = new URL(request.url);
  const rawIds = url.searchParams.getAll("ids");
  const searchParams = Object.fromEntries(url.searchParams.entries());
  const filters = parseLeadFilters(searchParams);

  let leads;
  if (rawIds.length > 0) {
    const ids = leadIdListSchema.safeParse(rawIds);
    if (!ids.success) return new NextResponse("Invalid selection.", { status: 400 });
    leads = await listLeadsByIds(ids.data);
  } else {
    leads = await listAllFilteredLeads(filters);
  }
  const csv = buildLeadsCsv(leads);
  const filename = rawIds.length > 0 ? "outboundbd-leads-selected.csv" : buildLeadsCsvFilename(filters);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
