import type { Metadata } from "next";
import Link from "next/link";

import { ClientStatusBadge } from "@/components/admin/clients/client-status-badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { DataTable, type DataTableColumn } from "@/components/admin/ui/data-table";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { Field, selectClass } from "@/components/admin/ui/form";
import { ClientsIcon, DownloadIcon, PlusIcon } from "@/components/admin/ui/icons";
import { ListToolbar, type ActiveFilter } from "@/components/admin/ui/list-toolbar";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { ViewTabs } from "@/components/admin/ui/view-tabs";
import { CLIENT_PLAN_LABELS, CLIENT_STATUS_LABELS } from "@/lib/agency-admin/clients-labels";
import { listClientsPage, type ClientListRow } from "@/lib/agency-admin/clients-repository";
import {
  CLIENTS_PAGE_SIZE,
  CLIENT_PLAN_VALUES,
  CLIENT_STATUS_VALUES,
  parseClientFilters,
  parseClientsPageParam,
  type ClientFiltersInput,
  type RawSearchParams,
} from "@/lib/agency-admin/clients-validation";
import { formatCents } from "@/lib/agency-admin/money";
import { clientsQueryString } from "@/lib/agency-admin/query";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Clients",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminClientsPageProps {
  searchParams: Promise<RawSearchParams>;
}

const COLUMNS: DataTableColumn<ClientListRow>[] = [
  {
    key: "company",
    header: "Company",
    primary: true,
    cell: (client) => (
      <div className="min-w-0">
        <Link href={`/admin/clients/${client.id}`} className="font-semibold text-ink underline-offset-4 hover:underline">
          {client.company}
        </Link>
        <p className="truncate text-xs text-ink-muted">{client.name}</p>
      </div>
    ),
  },
  { key: "plan", header: "Plan", cell: (client) => <span className="text-ink-muted">{CLIENT_PLAN_LABELS[client.plan]}</span> },
  {
    key: "monthly",
    header: "Monthly",
    numeric: true,
    cell: (client) => <span className="font-medium text-ink">{formatCents(client.monthlyAmountCents)}</span>,
  },
  { key: "status", header: "Status", cell: (client) => <ClientStatusBadge status={client.status} /> },
  {
    key: "start",
    header: "Start date",
    hideOnMobile: true,
    cell: (client) => <span className="whitespace-nowrap text-ink-muted">{utcInstantToDhakaDateOnly(client.startDate)}</span>,
  },
  {
    key: "next",
    header: "Next billing",
    cell: (client) => <span className="whitespace-nowrap text-ink-muted">{client.nextBillingDate ?? "N/A"}</span>,
  },
  {
    key: "collected",
    header: "Collected to date",
    numeric: true,
    hideOnMobile: true,
    cell: (client) => <span className="text-ink">{formatCents(client.amountCollectedToDateCents)}</span>,
  },
];

function clientsHref(filters: ClientFiltersInput, extra: Record<string, string> = {}): string {
  const query = clientsQueryString(filters, extra);
  return query ? `/admin/clients?${query}` : "/admin/clients";
}

function activeFilters(filters: ClientFiltersInput): ActiveFilter[] {
  const chips: ActiveFilter[] = [];
  const without = (key: keyof ClientFiltersInput) => clientsHref({ ...filters, [key]: undefined });
  if (filters.q) chips.push({ label: `Search: ${filters.q}`, removeHref: without("q") });
  if (filters.status) chips.push({ label: `Status: ${CLIENT_STATUS_LABELS[filters.status]}`, removeHref: without("status") });
  if (filters.plan) chips.push({ label: `Plan: ${CLIENT_PLAN_LABELS[filters.plan]}`, removeHref: without("plan") });
  return chips;
}

export default async function AdminClientsPage({ searchParams }: AdminClientsPageProps) {
  await requireAdminPage();
  const resolvedSearchParams = await searchParams;
  const filters = parseClientFilters(resolvedSearchParams);
  const page = parseClientsPageParam(resolvedSearchParams.page);

  const { clients, totalCount } = await listClientsPage(filters, page, CLIENTS_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(totalCount / CLIENTS_PAGE_SIZE));
  const hasFilters = Object.keys(filters).length > 0;

  const csvHref = `/admin/clients/export?${clientsQueryString(filters)}`;

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Clients"
        description="Paying clients, their plan and billing. A client is a business record, never a login."
        actions={
          <>
            <a href={csvHref} className={adminButtonClass({ variant: "secondary" })}>
              <DownloadIcon className="size-4" />
              Download CSV
            </a>
            <Link href="/admin/clients/new" className={adminButtonClass()}>
              <PlusIcon className="size-4" />
              Add client
            </Link>
          </>
        }
      />

      <ViewTabs
        label="Client views"
        className="mb-4"
        tabs={[
          { href: clientsHref({ ...filters, billing: undefined }), label: "All clients", active: !filters.billing },
          { href: clientsHref({ ...filters, billing: "week" }), label: "Billing in the next 7 days", active: filters.billing === "week" },
        ]}
      />

      <ListToolbar
        action="/admin/clients"
        search={{ label: "Search clients", placeholder: "Name, company or email", defaultValue: filters.q }}
        hidden={{ billing: filters.billing }}
        active={activeFilters(filters)}
        clearHref={filters.billing ? `/admin/clients?billing=${filters.billing}` : "/admin/clients"}
      >
        <Field label="Status" htmlFor="clients-status">
          <select id="clients-status" name="status" defaultValue={filters.status ?? ""} className={selectClass}>
            <option value="">All</option>
            {CLIENT_STATUS_VALUES.map((status) => (
              <option key={status} value={status}>
                {CLIENT_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Plan" htmlFor="clients-plan">
          <select id="clients-plan" name="plan" defaultValue={filters.plan ?? ""} className={selectClass}>
            <option value="">All</option>
            {CLIENT_PLAN_VALUES.map((plan) => (
              <option key={plan} value={plan}>
                {CLIENT_PLAN_LABELS[plan]}
              </option>
            ))}
          </select>
        </Field>
      </ListToolbar>

      <Card className="mt-4 overflow-hidden" as="div">
        <p className="border-b border-hairline px-5 py-3 text-sm text-ink-muted">
          <span className="font-semibold text-ink">{totalCount}</span> {totalCount === 1 ? "client" : "clients"} found.
        </p>
        <DataTable
          columns={COLUMNS}
          rows={clients}
          rowKey={(client) => client.id}
          rowHref={(client) => `/admin/clients/${client.id}`}
          caption="Clients"
          minWidthClass="md:min-w-[880px]"
          empty={
            <EmptyState
              icon={<ClientsIcon className="size-6" />}
              title={hasFilters ? "No clients match these filters." : "No clients yet."}
              description={
                hasFilters
                  ? "Try a different status or plan, or clear the filters."
                  : "Convert a Won lead from its page, or add a client who didn't come through a lead."
              }
              action={
                hasFilters ? (
                  <Link href="/admin/clients" className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                    Clear filters
                  </Link>
                ) : undefined
              }
            />
          }
        />
        <Pagination
          page={page}
          totalPages={totalPages}
          hrefForPage={(target) => clientsHref(filters, { page: String(target) })}
        />
      </Card>
    </AdminPage>
  );
}
