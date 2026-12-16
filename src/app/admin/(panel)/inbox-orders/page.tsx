import type { Metadata } from "next";
import Link from "next/link";

import { StageBadge } from "@/components/admin/leads/stage-badge";
import { Badge } from "@/components/admin/ui/badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { DataTable, type DataTableColumn } from "@/components/admin/ui/data-table";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { OrdersIcon } from "@/components/admin/ui/icons";
import { ListToolbar } from "@/components/admin/ui/list-toolbar";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { ViewTabs } from "@/components/admin/ui/view-tabs";
import { formatDhakaDateOnly } from "@/lib/agency-admin/format-date";
import {
  getLeadQueueCounts,
  listInboxOrdersPage,
  parseOrderView,
  type InboxOrderRow,
  type OrderView,
} from "@/lib/agency-admin/lead-queues";
import { formatCents } from "@/lib/agency-admin/money";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { LEADS_PAGE_SIZE, parseLeadFilters, parseLeadsPageParam, type RawSearchParams } from "@/lib/agency-admin/validation";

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

function viewHref(view: OrderView, extra: { page?: number; q?: string } = {}): string {
  const params = new URLSearchParams();
  if (view !== "waiting") params.set("view", view);
  if (extra.q) params.set("q", extra.q);
  if (extra.page && extra.page > 1) params.set("page", String(extra.page));
  const query = params.toString();
  return query ? `/admin/inbox-orders?${query}` : "/admin/inbox-orders";
}

/** Proposal sent means invoiced and Won means paid (CLAUDE.md, "Inbox orders"). */
function InvoiceState({ order }: { order: InboxOrderRow }) {
  if (order.lead.status === "WON") return <Badge tone="success">Paid</Badge>;
  if (order.lead.status === "PROPOSAL_SENT") return <Badge tone="dark">Invoiced</Badge>;
  if (order.lead.status === "LOST") return <Badge tone="muted">Lost</Badge>;
  return <Badge tone="neutral">Not invoiced</Badge>;
}

const COLUMNS: DataTableColumn<InboxOrderRow>[] = [
  {
    key: "reference",
    header: "Order",
    primary: true,
    cell: (order) => (
      <div className="min-w-0">
        <Link
          href={`/admin/leads/${order.lead.id}`}
          className="font-semibold text-ink underline-offset-4 hover:underline"
        >
          {order.reference ?? "No reference"}
        </Link>
        {order.orderCount > 1 ? <span className="ml-2 text-xs text-ink-muted">{order.orderCount} orders, latest shown</span> : null}
        <p className="truncate text-xs text-ink-muted">{order.lead.company ?? order.lead.name}</p>
      </div>
    ),
  },
  {
    key: "company",
    header: "Company",
    hideOnMobile: true,
    cell: (order) => (
      <div className="min-w-0">
        <p className="truncate text-ink">{order.lead.company ?? order.lead.name}</p>
        <p className="truncate text-xs text-ink-muted">{order.lead.email}</p>
      </div>
    ),
  },
  {
    key: "inboxes",
    header: "Inboxes",
    numeric: true,
    cell: (order) =>
      order.totalInboxes === undefined ? (
        <span className="text-ink-muted">Not recorded</span>
      ) : (
        <span className="whitespace-nowrap">
          <span className="font-medium text-ink">{order.totalInboxes}</span>
          <span className="block text-xs text-ink-muted">
            Google {order.googleInboxes ?? 0}, Microsoft {order.microsoftInboxes ?? 0}
          </span>
        </span>
      ),
  },
  {
    key: "invoice",
    header: "First invoice",
    numeric: true,
    cell: (order) =>
      order.firstInvoiceCents === undefined ? (
        <span className="text-ink-muted">Not recorded</span>
      ) : (
        <span className="font-medium text-ink">{formatCents(order.firstInvoiceCents)}</span>
      ),
  },
  {
    key: "date",
    header: "Ordered",
    cell: (order) => (
      <span className="whitespace-nowrap text-ink-muted">{formatDhakaDateOnly(order.orderedAt ?? order.lead.createdAt)}</span>
    ),
  },
  { key: "invoiced", header: "Invoice", cell: (order) => <InvoiceState order={order} /> },
  { key: "stage", header: "Stage", hideOnMobile: true, cell: (order) => <StageBadge status={order.lead.status} /> },
];

/**
 * Orders from `/cold-email-inboxes`: leads tagged `mailbox-order`, each with
 * its latest order from the timeline. The stage is the order's state:
 * Proposal sent means invoiced, Won means paid. Search takes a name, an
 * email, a company or an order reference (MO-...).
 */
export default async function AdminInboxOrdersPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdminPage();
  const params = await searchParams;
  const view = parseOrderView(params.view);
  const page = parseLeadsPageParam(params.page);
  const q = parseLeadFilters(params).q;

  const [{ orders, totalCount }, counts] = await Promise.all([
    listInboxOrdersPage(view, q, page, LEADS_PAGE_SIZE),
    getLeadQueueCounts(),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / LEADS_PAGE_SIZE));

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Inbox orders"
        description="Google Workspace and Microsoft 365 inbox orders. Move a lead to Proposal sent once invoiced, and to Won once paid."
        actions={
          <Link href="/admin/leads?view=all&tag=mailbox-order" className={adminButtonClass({ variant: "secondary" })}>
            Filter in Leads
          </Link>
        }
      />

      <ViewTabs
        label="Order views"
        className="mb-4"
        tabs={(Object.keys(VIEW_LABELS) as OrderView[]).map((key) => ({
          href: viewHref(key, { q }),
          label: VIEW_LABELS[key],
          count: counts.orders[key],
          active: key === view,
        }))}
      />

      <ListToolbar
        action="/admin/inbox-orders"
        search={{ label: "Search inbox orders", placeholder: "MO- reference, name, email or company", defaultValue: q }}
        hidden={{ view: view === "waiting" ? undefined : view }}
        active={q ? [{ label: `Search: ${q}`, removeHref: viewHref(view) }] : []}
        clearHref={viewHref(view)}
      />

      <Card className="mt-4 overflow-hidden" as="div">
        <p className="border-b border-hairline px-5 py-3 text-sm text-ink-muted">
          <span className="font-semibold text-ink">{totalCount}</span> {totalCount === 1 ? "order" : "orders"} found.
        </p>
        <DataTable
          columns={COLUMNS}
          rows={orders}
          rowKey={(order) => order.lead.id}
          rowHref={(order) => `/admin/leads/${order.lead.id}`}
          caption={`Inbox orders: ${VIEW_LABELS[view]}`}
          minWidthClass="md:min-w-[900px]"
          empty={
            <EmptyState
              icon={<OrdersIcon className="size-6" />}
              title={q ? "No order matches this search." : EMPTY_LINES[view]}
              action={
                q ? (
                  <Link href={viewHref(view)} className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                    Clear search
                  </Link>
                ) : (
                  <Link
                    href="/cold-email-inboxes"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={adminButtonClass({ variant: "secondary", size: "sm" })}
                  >
                    View the order page
                  </Link>
                )
              }
            />
          }
        />
        <Pagination page={page} totalPages={totalPages} hrefForPage={(target) => viewHref(view, { page: target, q })} />
      </Card>
    </AdminPage>
  );
}
