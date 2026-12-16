import type { Metadata } from "next";

import { FollowUpsCard } from "@/components/admin/follow-ups-card";
import { PipelineStages } from "@/components/admin/pipeline-stages";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { WorkspaceCapacityCard } from "@/components/admin/workspace-capacity-card";
import { FilterBar } from "@/components/admin/ui/filter-bar";
import { Field, inputClass } from "@/components/admin/ui/form";
import { AdminPage, Card, CardBody, CardHeader, PageHeader } from "@/components/admin/ui/page";
import { StatCard } from "@/components/admin/ui/stat-card";
import { getClientCounts, getCurrentMrrCents } from "@/lib/agency-admin/clients-repository";
import { getDashboardStats, getPipelineStageCounts, listDueFollowUps } from "@/lib/agency-admin/leads-repository";
import { CLOSED_STATUSES, SOURCE_LABELS, STATUS_LABELS } from "@/lib/agency-admin/labels";
import { averageCents, formatCents } from "@/lib/agency-admin/money";
import { getMonthlyCollectedSeries, getRevenueByType } from "@/lib/agency-admin/payments-repository";
import { defaultDhakaDateRange } from "@/lib/agency-admin/timezone";
import { parseLeadFilters, type RawSearchParams } from "@/lib/agency-admin/validation";
import { getAdminWorkspaceCapacity } from "@/lib/infrastructure/capacity-repository";
import type { InquirySource, InquiryStatus } from "@/lib/models/inquiry";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminDashboardPageProps {
  searchParams: Promise<RawSearchParams>;
}

function formatRate(count: number, total: number): string {
  if (total === 0) return "0.0%";
  return `${((count / total) * 100).toFixed(1)}%`;
}

export default async function AdminDashboardPage({ searchParams }: AdminDashboardPageProps) {
  await requireAdminPage();
  const resolvedSearchParams = await searchParams;
  const parsed = parseLeadFilters(resolvedSearchParams);
  const defaultRange = defaultDhakaDateRange();
  const from = parsed.from ?? defaultRange.from;
  const to = parsed.to ?? defaultRange.to;

  const [stats, revenueByType, mrrCents, clientCounts, monthlySeries, stageCounts, followUps, workspaceCapacity] = await Promise.all([
    getDashboardStats({ from, to }),
    getRevenueByType({ from, to }),
    getCurrentMrrCents(),
    getClientCounts(),
    getMonthlyCollectedSeries(6),
    getPipelineStageCounts(),
    listDueFollowUps(8),
    getAdminWorkspaceCapacity(),
  ]);
  const averageRevenuePerActiveClientCents = averageCents(mrrCents, clientCounts.active);
  const openLeads = Object.entries(stageCounts)
    .filter(([status]) => !CLOSED_STATUSES.includes(status as InquiryStatus))
    .reduce((sum, [, count]) => sum + count, 0);
  const collectedThisMonthCents = monthlySeries.at(-1)?.collectedCents ?? 0;

  return (
    <AdminPage>
      <PageHeader
        title="Dashboard"
        description="Pipeline, clients and revenue at a glance. All dates are Asia/Dhaka time."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Open leads" value={String(openLeads)} hint="Every stage except Won and Lost" testId="open-leads" />
        <StatCard
          label="Active clients"
          value={String(clientCounts.active)}
          testId="clients-active"
          hint={
            <>
              <span data-testid="clients-paused">{clientCounts.paused}</span> paused ·{" "}
              <span data-testid="clients-ended">{clientCounts.ended}</span> ended
            </>
          }
        />
        <StatCard
          label="Current MRR"
          value={formatCents(mrrCents)}
          hint="Committed by active clients, not cash in hand"
          testId="current-mrr"
          emphasis
        />
        <StatCard
          label="Collected this month"
          value={formatCents(collectedThisMonthCents)}
          hint="Real payments received"
          testId="collected-this-month"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <FollowUpsCard leads={followUps.leads} totalCount={followUps.totalCount} />
        </div>
        <Card className="lg:col-span-2">
          <CardHeader title="Leads by stage" description="Every lead, right now. Select a stage to see its leads." />
          <CardBody className="px-3">
            <PipelineStages counts={stageCounts} />
          </CardBody>
        </Card>
        <div className="lg:col-span-5">
          <WorkspaceCapacityCard capacity={workspaceCapacity} showEditLink />
        </div>
        <Card className="lg:col-span-5">
          <CardHeader
            title="Collected revenue, last 6 months"
            description="Payments received per calendar month. Always the last 6 months, whatever range is picked below."
          />
          <CardBody>
            <RevenueChart series={monthlySeries} />
          </CardBody>
        </Card>
      </div>

      <section aria-labelledby="range-heading" className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="range-heading" className="text-xl text-ink">
              Selected range
            </h2>
            <p className="mt-1 text-sm text-ink-muted">Leads created and payments received between these dates.</p>
          </div>
        </div>

        <FilterBar clearHref="/admin" className="lg:flex-nowrap">
          <Field label="From" htmlFor="from" className="lg:w-44">
            <input id="from" type="date" name="from" defaultValue={from} className={inputClass} />
          </Field>
          <Field label="To" htmlFor="to" className="lg:w-44">
            <input id="to" type="date" name="to" defaultValue={to} className={inputClass} />
          </Field>
          <p className="self-center text-xs text-ink-muted sm:col-span-2 lg:mr-auto">Clear resets to the last 30 days.</p>
        </FilterBar>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard label="New leads" value={String(stats.totalLeads)} testId="total-leads" />
          <StatCard
            label="Reached call booked"
            value={String(stats.toCallBookedOrBeyond)}
            hint={`${formatRate(stats.toCallBookedOrBeyond, stats.totalLeads)} of new leads`}
          />
          <StatCard label="Won" value={String(stats.toWon)} hint={`${formatRate(stats.toWon, stats.totalLeads)} of new leads`} />
          <StatCard label="Average MRR per active client" value={formatCents(averageRevenuePerActiveClientCents)} />
          <StatCard label="Collected: setup fees" value={formatCents(revenueByType.setupCents)} testId="collected-setup" />
          <StatCard label="Collected: monthly fees" value={formatCents(revenueByType.monthlyCents)} testId="collected-monthly" />
          <StatCard label="Collected: total" value={formatCents(revenueByType.totalCents)} testId="collected-total" />
        </div>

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
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <Card>
      <CardHeader title={title} />
      <CardBody>
        {rows.length === 0 ? (
          <p className="text-sm text-ink-muted">{emptyMessage}</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {rows.map((row) => (
              <li key={row.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-ink">{row.label}</span>
                  <span className="font-semibold tabular-nums">{row.count}</span>
                </div>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-canvas-alt">
                  <span className="block h-full rounded-full bg-action/60" style={{ width: `${(row.count / total) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
