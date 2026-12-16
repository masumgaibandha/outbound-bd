import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/admin/ui/badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { DataTable, type DataTableColumn } from "@/components/admin/ui/data-table";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { Field, inputClass, selectClass } from "@/components/admin/ui/form";
import { DownloadIcon, PaymentsIcon, PlusIcon } from "@/components/admin/ui/icons";
import { ListToolbar, type ActiveFilter } from "@/components/admin/ui/list-toolbar";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { PAYMENT_METHOD_LABELS, PAYMENT_TYPE_LABELS } from "@/lib/agency-admin/clients-labels";
import { listClientOptions } from "@/lib/agency-admin/clients-repository";
import { formatCents } from "@/lib/agency-admin/money";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { listPaymentsPage, type PaymentListRow } from "@/lib/agency-admin/payments-repository";
import {
  PAYMENTS_PAGE_SIZE,
  PAYMENT_METHOD_VALUES,
  PAYMENT_TYPE_VALUES,
  parsePaymentFilters,
  parsePaymentsPageParam,
  type PaymentFiltersInput,
  type RawSearchParams,
} from "@/lib/agency-admin/payments-validation";
import { paymentsQueryString } from "@/lib/agency-admin/query";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";

export const metadata: Metadata = {
  title: "Payments",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminPaymentsPageProps {
  searchParams: Promise<RawSearchParams>;
}

const COLUMNS: DataTableColumn<PaymentListRow>[] = [
  {
    key: "client",
    header: "Client",
    primary: true,
    cell: (payment) => (
      <div className="min-w-0">
        <Link
          href={`/admin/clients/${payment.clientId}#payments`}
          className="font-semibold text-ink underline-offset-4 hover:underline"
        >
          {payment.clientCompany}
        </Link>
        {payment.note ? <p className="truncate text-xs text-ink-muted">{payment.note}</p> : null}
      </div>
    ),
  },
  {
    key: "paid",
    header: "Date paid",
    cell: (payment) => <span className="whitespace-nowrap text-ink-muted">{utcInstantToDhakaDateOnly(payment.paidAt)}</span>,
  },
  {
    key: "amount",
    header: "Amount",
    numeric: true,
    cell: (payment) => <span className="font-semibold text-ink">{formatCents(payment.amountCents)}</span>,
  },
  { key: "method", header: "Method", cell: (payment) => <span className="text-ink-muted">{PAYMENT_METHOD_LABELS[payment.method]}</span> },
  { key: "type", header: "Type", cell: (payment) => <Badge tone="neutral">{PAYMENT_TYPE_LABELS[payment.type]}</Badge> },
  {
    key: "reference",
    header: "Reference",
    hideOnMobile: true,
    cell: (payment) => <span className="text-ink-muted">{payment.reference ?? "None"}</span>,
  },
];

function paymentsHref(filters: PaymentFiltersInput, extra: Record<string, string> = {}): string {
  const query = paymentsQueryString(filters, extra);
  return query ? `/admin/payments?${query}` : "/admin/payments";
}

/**
 * Money actually received, recorded by hand. A row opens the client's page,
 * where its payments can be edited or deleted.
 */
export default async function AdminPaymentsPage({ searchParams }: AdminPaymentsPageProps) {
  await requireAdminPage();
  const resolvedSearchParams = await searchParams;
  const filters = parsePaymentFilters(resolvedSearchParams);
  const page = parsePaymentsPageParam(resolvedSearchParams.page);

  const [{ payments, totalCount }, clientOptions] = await Promise.all([
    listPaymentsPage(filters, page, PAYMENTS_PAGE_SIZE),
    listClientOptions(),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / PAYMENTS_PAGE_SIZE));
  const hasFilters = Object.keys(filters).length > 0;

  const without = (key: keyof PaymentFiltersInput) => paymentsHref({ ...filters, [key]: undefined });
  const active: ActiveFilter[] = [];
  if (filters.clientId) {
    const company = clientOptions.find((client) => client.id === filters.clientId)?.company ?? "Unknown client";
    active.push({ label: `Client: ${company}`, removeHref: without("clientId") });
  }
  if (filters.method) active.push({ label: `Method: ${PAYMENT_METHOD_LABELS[filters.method]}`, removeHref: without("method") });
  if (filters.type) active.push({ label: `Type: ${PAYMENT_TYPE_LABELS[filters.type]}`, removeHref: without("type") });
  if (filters.from) active.push({ label: `Paid from ${filters.from}`, removeHref: without("from") });
  if (filters.to) active.push({ label: `Paid to ${filters.to}`, removeHref: without("to") });

  const csvHref = `/admin/payments/export?${paymentsQueryString(filters)}`;

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Payments"
        description="Money actually received, recorded by hand. Open a row to edit or delete it on the client's page. Dates are Asia/Dhaka."
        actions={
          <>
            <a href={csvHref} className={adminButtonClass({ variant: "secondary" })}>
              <DownloadIcon className="size-4" />
              Download CSV
            </a>
            <Link href="/admin/payments/new" className={adminButtonClass()}>
              <PlusIcon className="size-4" />
              Record payment
            </Link>
          </>
        }
      />

      <ListToolbar action="/admin/payments" active={active} clearHref="/admin/payments">
        <Field label="Client" htmlFor="payments-client">
          <select id="payments-client" name="clientId" defaultValue={filters.clientId ?? ""} className={selectClass}>
            <option value="">All</option>
            {clientOptions.map((client) => (
              <option key={client.id} value={client.id}>
                {client.company}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Method" htmlFor="payments-method">
          <select id="payments-method" name="method" defaultValue={filters.method ?? ""} className={selectClass}>
            <option value="">All</option>
            {PAYMENT_METHOD_VALUES.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Type" htmlFor="payments-type">
          <select id="payments-type" name="type" defaultValue={filters.type ?? ""} className={selectClass}>
            <option value="">All</option>
            {PAYMENT_TYPE_VALUES.map((type) => (
              <option key={type} value={type}>
                {PAYMENT_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Paid from" htmlFor="payments-from">
            <input id="payments-from" type="date" name="from" defaultValue={filters.from ?? ""} className={inputClass} />
          </Field>
          <Field label="Paid to" htmlFor="payments-to">
            <input id="payments-to" type="date" name="to" defaultValue={filters.to ?? ""} className={inputClass} />
          </Field>
        </div>
      </ListToolbar>

      <Card className="mt-4 overflow-hidden" as="div">
        <p className="border-b border-hairline px-5 py-3 text-sm text-ink-muted">
          <span className="font-semibold text-ink">{totalCount}</span> {totalCount === 1 ? "payment" : "payments"} found.
        </p>
        <DataTable
          columns={COLUMNS}
          rows={payments}
          rowKey={(payment) => payment.id}
          rowHref={(payment) => `/admin/clients/${payment.clientId}#payments`}
          caption="Payments"
          minWidthClass="md:min-w-[820px]"
          empty={
            <EmptyState
              icon={<PaymentsIcon className="size-6" />}
              title={hasFilters ? "No payments match these filters." : "No payments yet."}
              description={
                hasFilters
                  ? "Try a wider date range or a different client, or clear the filters."
                  : "Record a payment once the money has arrived."
              }
              action={
                hasFilters ? (
                  <Link href="/admin/payments" className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                    Clear filters
                  </Link>
                ) : (
                  <Link href="/admin/payments/new" className={adminButtonClass({ size: "sm" })}>
                    Record payment
                  </Link>
                )
              }
            />
          }
        />
        <Pagination page={page} totalPages={totalPages} hrefForPage={(target) => paymentsHref(filters, { page: String(target) })} />
      </Card>
    </AdminPage>
  );
}
