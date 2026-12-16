import type { Metadata } from "next";
import Link from "next/link";

import { LeadTable } from "@/components/admin/leads/lead-table";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { Field, selectClass } from "@/components/admin/ui/form";
import { FollowUpsIcon } from "@/components/admin/ui/icons";
import { ListToolbar, type ActiveFilter } from "@/components/admin/ui/list-toolbar";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { ViewTabs } from "@/components/admin/ui/view-tabs";
import { CHANNEL_LABELS, CHANNEL_VALUES } from "@/lib/agency-admin/labels";
import {
  FOLLOW_UP_VIEW_SORT,
  followUpViewQuery,
  getLeadQueueCounts,
  parseFollowUpView,
  type FollowUpView,
} from "@/lib/agency-admin/lead-queues";
import { buildLeadsFilterQuery, listLeadsWhere } from "@/lib/agency-admin/leads-repository";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { LEADS_PAGE_SIZE, parseLeadFilters, parseLeadsPageParam, type RawSearchParams } from "@/lib/agency-admin/validation";

export const metadata: Metadata = {
  title: "Follow-ups",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const VIEW_LABELS: Record<FollowUpView, string> = {
  due: "Due today or earlier",
  overdue: "Overdue",
  week: "Next 7 days",
  uncontacted: "New, no contact after 24 hours",
};

const EMPTY_LINES: Record<FollowUpView, string> = {
  due: "Nothing is due today.",
  overdue: "No follow-up is overdue.",
  week: "Nothing is due in the next 7 days.",
  uncontacted: "Every new lead has been contacted.",
};

interface Narrowing {
  q?: string;
  channel?: string;
}

function viewHref(view: FollowUpView, narrowing: Narrowing = {}, page?: number): string {
  const params = new URLSearchParams();
  if (view !== "due") params.set("view", view);
  if (narrowing.q) params.set("q", narrowing.q);
  if (narrowing.channel) params.set("channel", narrowing.channel);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/follow-ups?${query}` : "/admin/follow-ups";
}

/** The follow-up queue: open leads due for a touch, and new leads nobody has contacted yet. Times are Asia/Dhaka. */
export default async function AdminFollowUpsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdminPage();
  const params = await searchParams;
  const view = parseFollowUpView(params.view);
  const page = parseLeadsPageParam(params.page);
  const { q, channel } = parseLeadFilters(params);
  const narrowing: Narrowing = { q, channel };
  const now = new Date();

  const query = q || channel ? { $and: [followUpViewQuery(view, now), buildLeadsFilterQuery({ q, channel }, now)] } : followUpViewQuery(view, now);
  const [{ leads, totalCount }, counts] = await Promise.all([
    listLeadsWhere(query, FOLLOW_UP_VIEW_SORT[view], page, LEADS_PAGE_SIZE),
    getLeadQueueCounts(now),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / LEADS_PAGE_SIZE));

  const active: ActiveFilter[] = [];
  if (q) active.push({ label: `Search: ${q}`, removeHref: viewHref(view, { channel }) });
  if (channel) {
    active.push({
      label: `Channel: ${CHANNEL_LABELS[channel as keyof typeof CHANNEL_LABELS]}`,
      removeHref: viewHref(view, { q }),
    });
  }

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Follow-ups"
        description="Open leads due for a touch, oldest first. Dates are Asia/Dhaka."
        actions={
          <Link href="/admin/leads?sort=follow-up" className={adminButtonClass({ variant: "secondary" })}>
            All leads by follow-up
          </Link>
        }
      />

      <ViewTabs
        label="Follow-up views"
        className="mb-4"
        tabs={(Object.keys(VIEW_LABELS) as FollowUpView[]).map((key) => ({
          href: viewHref(key, narrowing),
          label: VIEW_LABELS[key],
          count: counts.followUps[key],
          active: key === view,
          overdue: key === "overdue" || key === "uncontacted",
        }))}
      />

      <ListToolbar
        action="/admin/follow-ups"
        search={{ label: "Search follow-ups", placeholder: "Name, email, company or domain", defaultValue: q }}
        hidden={{ view: view === "due" ? undefined : view }}
        active={active}
        clearHref={viewHref(view)}
      >
        <Field label="Channel" htmlFor="follow-ups-channel">
          <select id="follow-ups-channel" name="channel" defaultValue={channel ?? ""} className={selectClass}>
            <option value="">Any</option>
            {CHANNEL_VALUES.map((value) => (
              <option key={value} value={value}>
                {CHANNEL_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>
      </ListToolbar>

      <Card className="mt-4 overflow-hidden" as="div">
        <p className="border-b border-hairline px-5 py-3 text-sm text-ink-muted">
          <span className="font-semibold text-ink">{totalCount}</span> {totalCount === 1 ? "lead" : "leads"} found.
        </p>
        <LeadTable
          leads={leads}
          caption={`Follow-ups: ${VIEW_LABELS[view]}`}
          empty={
            <EmptyState
              icon={<FollowUpsIcon className="size-6" />}
              title={active.length > 0 ? "No follow-up matches these filters." : EMPTY_LINES[view]}
              action={
                active.length > 0 ? (
                  <Link href={viewHref(view)} className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                    Clear filters
                  </Link>
                ) : (
                  <Link href="/admin/leads" className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                    Open leads
                  </Link>
                )
              }
            />
          }
        />
        <Pagination page={page} totalPages={totalPages} hrefForPage={(target) => viewHref(view, narrowing, target)} />
      </Card>
    </AdminPage>
  );
}
