import type { Metadata } from "next";
import Link from "next/link";

import { LeadTable } from "@/components/admin/leads/lead-table";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { Field, selectClass } from "@/components/admin/ui/form";
import { ToolsIcon } from "@/components/admin/ui/icons";
import { ListToolbar, type ActiveFilter } from "@/components/admin/ui/list-toolbar";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { STATUS_LABELS, STATUS_VALUES } from "@/lib/agency-admin/labels";
import { FREE_TOOL_LEAD_QUERY } from "@/lib/agency-admin/lead-queues";
import { buildLeadsFilterQuery, listLeadsWhere } from "@/lib/agency-admin/leads-repository";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { LEADS_PAGE_SIZE, parseLeadFilters, parseLeadsPageParam, type RawSearchParams } from "@/lib/agency-admin/validation";
import type { InquiryStatus } from "@/lib/models/inquiry";

export const metadata: Metadata = {
  title: "Free tools",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function pageHref(narrowing: { q?: string; status?: string }, page?: number): string {
  const params = new URLSearchParams();
  if (narrowing.q) params.set("q", narrowing.q);
  if (narrowing.status) params.set("status", narrowing.status);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/free-tools?${query}` : "/admin/free-tools";
}

/** Leads from the free tools (the Email Deliverability Checker's report and review popup), newest first. */
export default async function AdminFreeToolsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdminPage();
  const params = await searchParams;
  const page = parseLeadsPageParam(params.page);
  const { q, status } = parseLeadFilters(params);

  const query = q || status ? { $and: [FREE_TOOL_LEAD_QUERY, buildLeadsFilterQuery({ q, status })] } : FREE_TOOL_LEAD_QUERY;
  const { leads, totalCount } = await listLeadsWhere(query, { createdAt: -1 }, page, LEADS_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(totalCount / LEADS_PAGE_SIZE));

  const active: ActiveFilter[] = [];
  if (q) active.push({ label: `Search: ${q}`, removeHref: pageHref({ status }) });
  if (status) active.push({ label: `Stage: ${STATUS_LABELS[status as InquiryStatus]}`, removeHref: pageHref({ q }) });

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Free tools"
        description={`${totalCount} ${totalCount === 1 ? "lead" : "leads"} from the Email Deliverability Checker, newest first.`}
        actions={
          <Link href="/tools" target="_blank" rel="noopener noreferrer" className={adminButtonClass({ variant: "secondary" })}>
            Open the tools
          </Link>
        }
      />

      <ListToolbar
        action="/admin/free-tools"
        search={{ label: "Search free tool leads", placeholder: "Name, email, company or domain", defaultValue: q }}
        active={active}
        clearHref="/admin/free-tools"
      >
        <Field label="Stage" htmlFor="free-tools-status">
          <select id="free-tools-status" name="status" defaultValue={status ?? ""} className={selectClass}>
            <option value="">Any</option>
            {STATUS_VALUES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>
      </ListToolbar>

      <Card className="mt-4 overflow-hidden" as="div">
        <LeadTable
          leads={leads}
          caption="Leads from the free tools"
          empty={
            active.length > 0 ? (
              <EmptyState
                icon={<ToolsIcon className="size-6" />}
                title="No free tool lead matches these filters."
                action={
                  <Link href="/admin/free-tools" className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                    Clear filters
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={<ToolsIcon className="size-6" />}
                title="No leads from the free tools yet."
                action={
                  <Link
                    href="/tools/email-deliverability-checker"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={adminButtonClass({ variant: "secondary", size: "sm" })}
                  >
                    Try the checker
                  </Link>
                }
              />
            )
          }
        />
        <Pagination page={page} totalPages={totalPages} hrefForPage={(target) => pageHref({ q, status }, target)} />
      </Card>
    </AdminPage>
  );
}
