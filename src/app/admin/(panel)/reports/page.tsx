import type { Metadata } from "next";

import { BarList } from "@/components/admin/charts";
import { FilterBar } from "@/components/admin/ui/filter-bar";
import { Field, inputClass } from "@/components/admin/ui/form";
import { AdminPage, Card, CardBody, CardHeader, PageHeader } from "@/components/admin/ui/page";
import { SectionHeading } from "@/components/admin/ui/section-heading";
import { StatCard } from "@/components/admin/ui/stat-card";
import { getClientCounts, getCurrentMrrCents } from "@/lib/agency-admin/clients-repository";
import { SOURCE_LABELS, STATUS_LABELS } from "@/lib/agency-admin/labels";
import { getDashboardStats } from "@/lib/agency-admin/leads-repository";
import { averageCents, formatCents } from "@/lib/agency-admin/money";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { getRevenueByType } from "@/lib/agency-admin/payments-repository";
import { defaultDhakaDateRange } from "@/lib/agency-admin/timezone";
import { parseLeadFilters, type RawSearchParams } from "@/lib/agency-admin/validation";
import type { InquirySource, InquiryStatus } from "@/lib/models/inquiry";

export const metadata: Metadata = {
  title: "Reports",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function formatRate(count: number, total: number): string {
  if (total === 0) return "0.0%";
  return `${((count / total) * 100).toFixed(1)}%`;
}

/**
 * Any date range: leads created and payments received between two
 * Asia/Dhaka dates (default the last 30 days), with source, stage and UTM
 * breakdowns. Today (`/admin`) is the daily briefing; this is the look back.
 */
export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdminPage();
  const parsed = parseLeadFilters(await searchParams);
  const defaultRange = defaultDhakaDateRange();
  const from = parsed.from ?? defaultRange.from;
  const to = parsed.to ?? defaultRange.to;

  const [stats, revenueByType, mrrCents, clientCounts] = await Promise.all([
    getDashboardStats({ from, to }),
    getRevenueByType({ from, to }),
    getCurrentMrrCents(),
    getClientCounts(),
  ]);

  return (
    <AdminPage>
      <PageHeader
        title="Reports"
        meta={`${from} to ${to}`}
        description="Leads created and payments received between two dates. Dates are Asia/Dhaka."
      />

      <FilterBar clearHref="/admin/reports" className="lg:flex-nowrap">
        <Field label="From" htmlFor="from" className="lg:w-44">
          <input id="from" type="date" name="from" defaultValue={from} className={inputClass} />
        </Field>
        <Field label="To" htmlFor="to" className="lg:w-44">
          <input id="to" type="date" name="to" defaultValue={to} className={inputClass} />
        </Field>
        <p className="self-center text-xs text-ink-muted sm:col-span-2 lg:mr-auto">Clear resets to the last 30 days.</p>
      </FilterBar>

      <section aria-labelledby="reports-leads" className="mt-8">
        <SectionHeading id="reports-leads" title="Leads in this range" />
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-3">
          <StatCard label="New leads" value={String(stats.totalLeads)} testId="total-leads" emphasis />
          <StatCard
            label="Reached call booked"
            value={String(stats.toCallBookedOrBeyond)}
            hint={`${formatRate(stats.toCallBookedOrBeyond, stats.totalLeads)} of new leads`}
          />
          <StatCard label="Won" value={String(stats.toWon)} hint={`${formatRate(stats.toWon, stats.totalLeads)} of new leads`} />
        </div>
      </section>

      <section aria-labelledby="reports-revenue" className="mt-10">
        <SectionHeading id="reports-revenue" title="Collected in this range" note="Real payments received" />
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-3">
          <StatCard label="Setup fees" value={formatCents(revenueByType.setupCents)} testId="collected-setup" />
          <StatCard label="Monthly fees" value={formatCents(revenueByType.monthlyCents)} testId="collected-monthly" />
          <StatCard label="Total" value={formatCents(revenueByType.totalCents)} testId="collected-total" emphasis />
        </div>
      </section>

      <section aria-labelledby="reports-now" className="mt-10">
        <SectionHeading id="reports-now" title="Right now" note="Not limited to the range" />
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-3">
          <StatCard
            label="Current MRR"
            value={formatCents(mrrCents)}
            hint="Committed by active clients, not cash in hand"
            testId="current-mrr"
          />
          <StatCard
            label="Active clients"
            value={String(clientCounts.active)}
            testId="clients-active"
            hint={
              <>
                <span data-testid="clients-paused">{clientCounts.paused}</span> paused,{" "}
                <span data-testid="clients-ended">{clientCounts.ended}</span> ended
              </>
            }
          />
          <StatCard
            label="Average MRR per active client"
            value={formatCents(averageCents(mrrCents, clientCounts.active))}
          />
        </div>
      </section>

      <section aria-labelledby="reports-breakdowns" className="mt-10">
        <SectionHeading id="reports-breakdowns" title="Breakdowns" />
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <BreakdownCard
            title="Leads by source"
            rows={stats.bySource.map((row) => ({
              label: SOURCE_LABELS[row.source as InquirySource] ?? row.source,
              count: row.count,
            }))}
          />
          <BreakdownCard
            title="New leads in this range by stage"
            rows={stats.byStatus.map((row) => ({
              label: STATUS_LABELS[row.status as InquiryStatus] ?? row.status,
              count: row.count,
            }))}
          />
          <BreakdownCard
            title="Leads by UTM campaign"
            rows={stats.byUtmCampaign.map((row) => ({ label: row.campaign, count: row.count }))}
            emptyMessage="No UTM campaign data in this range."
          />
          <BreakdownCard
            title="Leads by UTM content"
            rows={stats.byUtmContent.map((row) => ({ label: row.content, count: row.count }))}
            emptyMessage="No UTM content data in this range."
          />
        </div>
      </section>
    </AdminPage>
  );
}

function BreakdownCard({
  title,
  rows,
  emptyMessage = "No leads in this range.",
}: {
  title: string;
  rows: { label: string; count: number }[];
  emptyMessage?: string;
}) {
  return (
    <Card>
      <CardHeader title={title} />
      <CardBody>
        {rows.length === 0 ? (
          <p className="text-sm text-ink-muted">{emptyMessage}</p>
        ) : (
          <BarList
            caption={title}
            data={[...rows]
              .sort((a, b) => b.count - a.count)
              .map((row) => ({ key: row.label, label: row.label, value: row.count }))}
          />
        )}
      </CardBody>
    </Card>
  );
}
