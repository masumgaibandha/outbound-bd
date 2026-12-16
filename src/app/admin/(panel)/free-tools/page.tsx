import type { Metadata } from "next";
import Link from "next/link";

import { LeadTable } from "@/components/admin/leads/lead-table";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { ToolsIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { FREE_TOOL_LEAD_QUERY } from "@/lib/agency-admin/lead-queues";
import { listLeadsWhere } from "@/lib/agency-admin/leads-repository";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { LEADS_PAGE_SIZE, parseLeadsPageParam, type RawSearchParams } from "@/lib/agency-admin/validation";

export const metadata: Metadata = {
  title: "Free tools",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Leads from the free tools (the Email Deliverability Checker's report and review popup), newest first. */
export default async function AdminFreeToolsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdminPage();
  const params = await searchParams;
  const page = parseLeadsPageParam(params.page);
  const { leads, totalCount } = await listLeadsWhere(FREE_TOOL_LEAD_QUERY, { createdAt: -1 }, page, LEADS_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(totalCount / LEADS_PAGE_SIZE));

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

      <Card className="overflow-hidden" as="div">
        <LeadTable
          leads={leads}
          caption="Leads from the free tools"
          empty={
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
          }
        />
        <Pagination
          page={page}
          totalPages={totalPages}
          hrefForPage={(target) => (target > 1 ? `/admin/free-tools?page=${target}` : "/admin/free-tools")}
        />
      </Card>
    </AdminPage>
  );
}
