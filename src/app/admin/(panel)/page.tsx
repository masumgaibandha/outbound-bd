import type { Metadata } from "next";
import Link from "next/link";

import { BarList, ColumnChart, type ColumnDatum } from "@/components/admin/charts";
import { PipelineStages } from "@/components/admin/pipeline-stages";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { LeadsIcon, ReportsIcon, ToolsIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, CardBody, CardHeader, PageHeader } from "@/components/admin/ui/page";
import { SectionHeading } from "@/components/admin/ui/section-heading";
import { StatCard } from "@/components/admin/ui/stat-card";
import { BILLING_SOON_DAYS } from "@/lib/agency-admin/billing";
import { dhakaGreeting, formatDhakaLongDate } from "@/lib/agency-admin/greeting";
import { CHANNEL_LABELS } from "@/lib/agency-admin/labels";
import { getPipelineStageCounts } from "@/lib/agency-admin/leads-repository";
import { formatCents } from "@/lib/agency-admin/money";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { getMonthlyCollectedSeries } from "@/lib/agency-admin/payments-repository";
import { ADMIN_ACTOR_NAME } from "@/lib/agency-admin/session";
import {
  PULSE_DAYS,
  WIN_RATE_DAYS,
  getFreeToolsWeek,
  getNeedsYouToday,
  getPulse,
  getRecentLeads,
} from "@/lib/agency-admin/today-repository";
import { getAdminWorkspaceCapacity } from "@/lib/infrastructure/capacity-repository";
import { getToolCheckSeries } from "@/lib/tools/tool-daily-counts";

export const metadata: Metadata = {
  title: "Today",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const DAY_LABEL = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });

function dayColumns(rows: { day: string; value: number }[], unit: [string, string]): ColumnDatum[] {
  return rows.map((row) => {
    const date = new Date(`${row.day}T00:00:00Z`);
    return {
      key: row.day,
      axisLabel: WEEKDAY.format(date),
      label: DAY_LABEL.format(date),
      value: row.value,
      display: `${row.value} ${row.value === 1 ? unit[0] : unit[1]}`,
    };
  });
}

function weekOnWeek(current: number, previous: number): string {
  if (current === previous) return `Same as the ${PULSE_DAYS} days before`;
  const difference = Math.abs(current - previous);
  return `${current > previous ? "Up" : "Down"} ${difference} on the ${PULSE_DAYS} days before (${previous})`;
}

/**
 * Today: the daily briefing. What needs Masum today (each figure links to
 * the list it counts), then the pulse of the business, the pipeline, new
 * leads, revenue and the free tools. Every figure is a live query; Asia/Dhaka
 * time throughout. The look back over any date range is /admin/reports.
 */
export default async function AdminTodayPage() {
  await requireAdminPage();
  const now = new Date();

  const [needs, pulse, recent, stageCounts, monthlySeries, toolsWeek, checkSeries, capacity] = await Promise.all([
    getNeedsYouToday(now),
    getPulse(now),
    getRecentLeads(now),
    getPipelineStageCounts(),
    getMonthlyCollectedSeries(6, now),
    getFreeToolsWeek(now),
    getToolCheckSeries("deliverability-checker", PULSE_DAYS, now),
    getAdminWorkspaceCapacity(),
  ]);

  const allClear =
    needs.overdueFollowUps + needs.uncontactedLeads + needs.ordersAwaitingInvoice + needs.paymentsDueThisWeek.count === 0;
  const collectedThisMonthCents = monthlySeries.at(-1)?.collectedCents ?? 0;
  const closedTotal = pulse.closed.won + pulse.closed.lost;
  const totalLeads = Object.values(stageCounts).reduce((sum, count) => sum + (count ?? 0), 0);
  const checksThisWeek = checkSeries.reduce((sum, row) => sum + row.checks, 0);

  return (
    <AdminPage>
      <PageHeader
        eyebrow={formatDhakaLongDate(now)}
        title={`${dhakaGreeting(now)}, ${ADMIN_ACTOR_NAME}`}
        description="What needs you today, then how the business is doing."
        actions={
          <Link href="/admin/reports" className={adminButtonClass({ variant: "secondary" })}>
            <ReportsIcon className="size-4" />
            Reports
          </Link>
        }
      />

      <section aria-labelledby="today-needs">
        <SectionHeading id="today-needs" title="Needs you today" note={allClear ? "All clear" : undefined} />
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          <StatCard
            label="Overdue follow-ups"
            value={String(needs.overdueFollowUps)}
            testId="needs-overdue"
            tone={needs.overdueFollowUps > 0 ? "overdue" : "default"}
            href="/admin/follow-ups?view=overdue"
            hint={needs.overdueFollowUps > 0 ? "Past their follow-up day" : "None overdue"}
          />
          <StatCard
            label="New, not contacted"
            value={String(needs.uncontactedLeads)}
            testId="needs-uncontacted"
            tone={needs.uncontactedLeads > 0 ? "overdue" : "default"}
            href="/admin/follow-ups?view=uncontacted"
            hint="Still New 24 hours after coming in"
          />
          <StatCard
            label="Orders to invoice"
            value={String(needs.ordersAwaitingInvoice)}
            testId="needs-orders"
            href="/admin/inbox-orders"
            hint="Inbox orders not invoiced yet"
          />
          <StatCard
            label="Payments due this week"
            value={String(needs.paymentsDueThisWeek.count)}
            testId="needs-payments"
            href="/admin/clients?billing=week"
            hint={
              needs.paymentsDueThisWeek.count > 0
                ? `${formatCents(needs.paymentsDueThisWeek.amountCents)} from active clients in the next ${BILLING_SOON_DAYS} days`
                : `No active client bills in the next ${BILLING_SOON_DAYS} days`
            }
          />
        </div>
      </section>

      <section aria-labelledby="today-pulse" className="mt-10">
        <SectionHeading id="today-pulse" title="Pulse" />
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-5">
          <StatCard
            label="MRR"
            value={formatCents(pulse.mrrCents)}
            testId="pulse-mrr"
            emphasis
            hint="Committed by active clients"
          />
          <StatCard
            label="Collected this month"
            value={formatCents(collectedThisMonthCents)}
            testId="pulse-collected"
            hint={
              pulse.mrrCents > 0
                ? `of ${formatCents(pulse.mrrCents)} due in monthly fees`
                : "No monthly fees due: no active clients"
            }
          />
          <StatCard
            label={`New leads, ${PULSE_DAYS} days`}
            value={String(pulse.newLeads.current)}
            testId="pulse-new-leads"
            href="/admin/leads"
            hint={weekOnWeek(pulse.newLeads.current, pulse.newLeads.previous)}
          />
          <StatCard
            label={`Calls booked, ${PULSE_DAYS} days`}
            value={String(pulse.callsBooked)}
            testId="pulse-calls"
            href="/admin/leads?status=CALL_BOOKED"
            hint="Leads moved to Call booked"
          />
          <StatCard
            label={`Win rate, ${WIN_RATE_DAYS} days`}
            value={closedTotal > 0 ? `${Math.round((pulse.closed.won / closedTotal) * 100)}%` : "None"}
            testId="pulse-win-rate"
            hint={
              closedTotal > 0
                ? `${pulse.closed.won} won, ${pulse.closed.lost} lost`
                : `No lead won or lost in ${WIN_RATE_DAYS} days`
            }
          />
        </div>
      </section>

      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Pipeline by stage" description="Every lead, right now. Select a stage to see its leads." />
          <CardBody>
            {totalLeads === 0 ? (
              <EmptyState
                compact
                icon={<LeadsIcon className="size-6" />}
                title="No leads yet."
                action={
                  <Link href="/admin/leads/new" className={adminButtonClass({ size: "sm" })}>
                    Add a lead
                  </Link>
                }
              />
            ) : (
              <PipelineStages counts={stageCounts} />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={`New leads, last ${PULSE_DAYS} days`} description="Per day, then by channel." />
          <CardBody className="flex flex-col gap-5">
            <ColumnChart
              caption={`New leads per day, last ${PULSE_DAYS} days`}
              data={dayColumns(
                recent.perDay.map((row) => ({ day: row.day, value: row.count })),
                ["lead", "leads"],
              )}
              empty={
                <EmptyState
                  compact
                  icon={<LeadsIcon className="size-6" />}
                  title={`No new leads in the last ${PULSE_DAYS} days.`}
                />
              }
            />
            {recent.byChannel.length > 0 ? (
              <BarList
                caption={`New leads by channel, last ${PULSE_DAYS} days`}
                data={recent.byChannel.map((row) => ({
                  key: row.channel,
                  label: CHANNEL_LABELS[row.channel],
                  value: row.count,
                  href: `/admin/leads?view=all&channel=${row.channel}`,
                }))}
              />
            ) : null}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Collected revenue, last 6 months" description="Payments received per calendar month." />
        <CardBody>
          <RevenueChart series={monthlySeries} />
        </CardBody>
      </Card>

      <section aria-labelledby="today-tools" className="mt-10">
        <SectionHeading
          id="today-tools"
          title={`Free tools, last ${PULSE_DAYS} days`}
          action={{ href: "/admin/free-tools", label: "Leads from the tools" }}
        />
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          <StatCard label="Checks run" value={String(checksThisWeek)} testId="tools-checks" hint="Email Deliverability Checker" />
          <StatCard label="PDF reports" value={String(toolsWeek.reports)} testId="tools-reports" hint="Reports asked for by email" />
          <StatCard
            label="Leads from tools"
            value={String(toolsWeek.leads)}
            testId="tools-leads"
            href="/admin/free-tools"
            hint="New leads the tools brought in"
          />
          <StatCard
            label="ReachInbox workspaces"
            value={
              <>
                <span data-testid="workspaces-used">{capacity.workspacesUsed}</span>
                <span className="text-lg text-ink-muted"> of {capacity.workspacesForClients}</span>
              </>
            }
            href="/admin/content/infrastructure"
            hint={capacity.addonAvailable ? "Add-on open on the site" : "Add-on closed: the site shows the waitlist"}
          />
        </div>
        <div className="mt-6">
          <ColumnChart
            caption={`Checks per day, last ${PULSE_DAYS} days`}
            heightClass="h-28"
            data={dayColumns(
              checkSeries.map((row) => ({ day: row.day, value: row.checks })),
              ["check", "checks"],
            )}
            empty={
              <EmptyState
                compact
                icon={<ToolsIcon className="size-6" />}
                title={`No checks in the last ${PULSE_DAYS} days.`}
                description="Checks are counted from the day this counter went live."
              />
            }
          />
        </div>
      </section>
    </AdminPage>
  );
}
