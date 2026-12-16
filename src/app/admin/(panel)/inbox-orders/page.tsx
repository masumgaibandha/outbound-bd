import type { Metadata } from "next";
import Link from "next/link";

import { LeadTable } from "@/components/admin/leads/lead-table";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { FilterChips } from "@/components/admin/ui/filter-chips";
import { OrdersIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { getLeadQueueCounts, orderViewQuery, parseOrderView, type OrderView } from "@/lib/agency-admin/lead-queues";
import { listLeadsWhere } from "@/lib/agency-admin/leads-repository";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { LEADS_PAGE_SIZE, parseLeadsPageParam, type RawSearchParams } from "@/lib/agency-admin/validation";

export const metadata: Metadata = {
  title: "Inbox orders",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const VIEW_LABELS: Record<OrderView, string> = {
  waiting: "Waiting for an invoice",
  invoiced: "Invoiced",
  paid: "Paid",
  all: "All orders",
};

const EMPTY_LINES: Record<OrderView, string> = {
  waiting: "No order is waiting for an invoice.",
  invoiced: "No invoice is out right now.",
  paid: "No order has been paid yet.",
  all: "No inbox orders yet.",
};

function viewHref(view: OrderView, page?: number): string {
  const params = new URLSearchParams();
  if (view !== "waiting") params.set("view", view);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/inbox-orders?${query}` : "/admin/inbox-orders";
}

/**
 * Orders from `/cold-email-inboxes`: leads tagged `mailbox-order`. The stage
 * is the order's state: Proposal sent means invoiced, Won means paid. Each
 * lead's timeline has the order reference, totals and prices.
 */
export default async function AdminInboxOrdersPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdminPage();
  const params = await searchParams;
  const view = parseOrderView(params.view);
  const page = parseLeadsPageParam(params.page);

  const [{ leads, totalCount }, counts] = await Promise.all([
    listLeadsWhere(orderViewQuery(view), { createdAt: view === "waiting" ? 1 : -1 }, page, LEADS_PAGE_SIZE),
    getLeadQueueCounts(),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / LEADS_PAGE_SIZE));

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Inbox orders"
        description="Google Workspace and Microsoft 365 inbox orders. Move a lead to Proposal sent once invoiced, and to Won once paid."
        actions={
          <Link href="/admin/leads?tag=mailbox-order" className={adminButtonClass({ variant: "secondary" })}>
            Filter in Leads
          </Link>
        }
      />

      <FilterChips
        label="Order views"
        chips={(Object.keys(VIEW_LABELS) as OrderView[]).map((key) => ({
          href: viewHref(key),
          label: VIEW_LABELS[key],
          count: counts.orders[key],
          active: key === view,
        }))}
      />

      <Card className="mt-5 overflow-hidden" as="div">
        <LeadTable
          leads={leads}
          caption={`Inbox orders: ${VIEW_LABELS[view]}`}
          empty={
            <EmptyState
              icon={<OrdersIcon className="size-6" />}
              title={EMPTY_LINES[view]}
              action={
                <Link href="/cold-email-inboxes" target="_blank" rel="noopener noreferrer" className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                  View the order page
                </Link>
              }
            />
          }
        />
        <Pagination page={page} totalPages={totalPages} hrefForPage={(target) => viewHref(view, target)} />
      </Card>
    </AdminPage>
  );
}
