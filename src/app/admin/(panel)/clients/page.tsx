import type { Metadata } from "next";
import Link from "next/link";

import { ClientStatusBadge } from "@/components/admin/clients/client-status-badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { DataTable, type DataTableColumn } from "@/components/admin/ui/data-table";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { FilterBar } from "@/components/admin/ui/filter-bar";
import { FilterChips } from "@/components/admin/ui/filter-chips";
import { Field, inputClass, selectClass } from "@/components/admin/ui/form";
import { ClientsIcon, DownloadIcon, PlusIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { CLIENT_PLAN_LABELS, CLIENT_STATUS_LABELS } from "@/lib/agency-admin/clients-labels";
import { listClientsPage, type ClientListRow } from "@/lib/agency-admin/clients-repository";
import {
  CLIENTS_PAGE_SIZE,
  CLIENT_PLAN_VALUES,
  CLIENT_STATUS_VALUES,
  parseClientFilters,
  parseClientsPageParam,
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
        <Link href={`/admin/clients/${client.id}`} className="font-semibold text-ink hover:text-action">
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
    className: "md:text-right",
    cell: (client) => <span className="font-medium text-ink tabular-nums">{formatCents(client.monthlyAmountCents)}</span>,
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
    className: "md:text-right",
    cell: (client) => <span className="text-ink tabular-nums">{formatCents(client.amountCollectedToDateCents)}</span>,
  },
];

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

      <FilterChips
        label="Client views"
        className="mb-4"
        chips={[
          { href: "/admin/clients", label: "All clients", active: !filters.billing },
          { href: "/admin/clients?billing=week", label: "Billing in the next 7 days", active: filters.billing === "week" },
        ]}
      />

      <FilterBar clearHref="/admin/clients" className="mb-5">
        {filters.billing ? <input type="hidden" name="billing" value={filters.billing} /> : null}
        <Field label="Search" htmlFor="clients-q" className="sm:col-span-2 lg:w-72">
          <input
            id="clients-q"
            type="search"
            name="q"
            defaultValue={filters.q ?? ""}
            placeholder="Name, company, or email"
            className={inputClass}
          />
        </Field>
        <Field label="Status" htmlFor="clients-status" className="lg:w-40">
          <select id="clients-status" name="status" defaultValue={filters.status ?? ""} className={selectClass}>
            <option value="">All</option>
            {CLIENT_STATUS_VALUES.map((status) => (
              <option key={status} value={status}>
                {CLIENT_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Plan" htmlFor="clients-plan" className="lg:w-40">
          <select id="clients-plan" name="plan" defaultValue={filters.plan ?? ""} className={selectClass}>
            <option value="">All</option>
            {CLIENT_PLAN_VALUES.map((plan) => (
              <option key={plan} value={plan}>
                {CLIENT_PLAN_LABELS[plan]}
              </option>
            ))}
          </select>
        </Field>
      </FilterBar>

      <Card>
        <p className="border-b border-hairline px-5 py-3 text-sm text-ink-muted">
          <span className="font-semibold text-ink">{totalCount}</span> {totalCount === 1 ? "client" : "clients"} found.
        </p>
        <DataTable
          columns={COLUMNS}
          rows={clients}
          rowKey={(client) => client.id}
          caption="Clients"
          minWidthClass="md:min-w-[880px]"
          empty={
            <EmptyState
              icon={<ClientsIcon />}
              title={hasFilters ? "No clients match these filters." : "No clients yet."}
              description={
                hasFilters
                  ? "Try a different status or plan, or clear the filters."
                  : "Convert a Won lead from its page, or add a client who didn't come through a lead."
              }
            />
          }
        />
        <Pagination
          page={page}
          totalPages={totalPages}
          hrefForPage={(target) => `/admin/clients?${clientsQueryString(filters, { page: String(target) })}`}
        />
      </Card>
    </AdminPage>
  );
}
