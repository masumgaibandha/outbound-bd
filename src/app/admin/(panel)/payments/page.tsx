import type { Metadata } from "next";

import { PaymentRow } from "@/components/admin/payment-row";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { FilterBar } from "@/components/admin/ui/filter-bar";
import { Field, inputClass, selectClass } from "@/components/admin/ui/form";
import { DownloadIcon, PaymentsIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { PAYMENT_METHOD_LABELS, PAYMENT_TYPE_LABELS } from "@/lib/agency-admin/clients-labels";
import { listClientOptions } from "@/lib/agency-admin/clients-repository";
import { listPaymentsPage } from "@/lib/agency-admin/payments-repository";
import {
  PAYMENTS_PAGE_SIZE,
  PAYMENT_METHOD_VALUES,
  PAYMENT_TYPE_VALUES,
  parsePaymentFilters,
  parsePaymentsPageParam,
  type RawSearchParams,
} from "@/lib/agency-admin/payments-validation";
import { paymentsQueryString } from "@/lib/agency-admin/query";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Payments",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminPaymentsPageProps {
  searchParams: Promise<RawSearchParams>;
}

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

  const csvHref = `/admin/payments/export?${paymentsQueryString(filters)}`;

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Payments"
        description="Money actually received, recorded by hand from a client's page. Dates are Asia/Dhaka."
        actions={
          <a href={csvHref} className={adminButtonClass({ variant: "secondary" })}>
            <DownloadIcon className="size-4" />
            Download CSV
          </a>
        }
      />

      <FilterBar clearHref="/admin/payments" className="mb-5">
        <Field label="Client" htmlFor="payments-client" className="sm:col-span-2 lg:w-60">
          <select id="payments-client" name="clientId" defaultValue={filters.clientId ?? ""} className={selectClass}>
            <option value="">All</option>
            {clientOptions.map((client) => (
              <option key={client.id} value={client.id}>
                {client.company}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Method" htmlFor="payments-method" className="lg:w-40">
          <select id="payments-method" name="method" defaultValue={filters.method ?? ""} className={selectClass}>
            <option value="">All</option>
            {PAYMENT_METHOD_VALUES.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Type" htmlFor="payments-type" className="lg:w-36">
          <select id="payments-type" name="type" defaultValue={filters.type ?? ""} className={selectClass}>
            <option value="">All</option>
            {PAYMENT_TYPE_VALUES.map((type) => (
              <option key={type} value={type}>
                {PAYMENT_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="From" htmlFor="payments-from" className="lg:w-40">
          <input id="payments-from" type="date" name="from" defaultValue={filters.from ?? ""} className={inputClass} />
        </Field>
        <Field label="To" htmlFor="payments-to" className="lg:w-40">
          <input id="payments-to" type="date" name="to" defaultValue={filters.to ?? ""} className={inputClass} />
        </Field>
      </FilterBar>

      <Card>
        <p className="border-b border-hairline px-5 py-3 text-sm text-ink-muted">
          <span className="font-semibold text-ink">{totalCount}</span> {totalCount === 1 ? "payment" : "payments"} found.
        </p>
        {payments.length === 0 ? (
          <EmptyState
            icon={<PaymentsIcon />}
            title={hasFilters ? "No payments match these filters." : "No payments yet."}
            description={
              hasFilters
                ? "Try a wider date range or a different client, or clear the filters."
                : "Record a payment from a client's page once the money has arrived."
            }
          />
        ) : (
          <div className="divide-y divide-hairline">
            {payments.map((payment) => (
              <PaymentRow key={payment.id} payment={payment} />
            ))}
          </div>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          hrefForPage={(target) => `/admin/payments?${paymentsQueryString(filters, { page: String(target) })}`}
        />
      </Card>
    </AdminPage>
  );
}
