import type { Metadata } from "next";
import Link from "next/link";

import { LeadTable } from "@/components/admin/leads/lead-table";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { FilterChips } from "@/components/admin/ui/filter-chips";
import { FollowUpsIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import {
  FOLLOW_UP_VIEW_SORT,
  followUpViewQuery,
  getLeadQueueCounts,
  parseFollowUpView,
  type FollowUpView,
} from "@/lib/agency-admin/lead-queues";
import { listLeadsWhere } from "@/lib/agency-admin/leads-repository";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { LEADS_PAGE_SIZE, parseLeadsPageParam, type RawSearchParams } from "@/lib/agency-admin/validation";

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

function viewHref(view: FollowUpView, page?: number): string {
  const params = new URLSearchParams();
  if (view !== "due") params.set("view", view);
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
  const now = new Date();

  const [{ leads, totalCount }, counts] = await Promise.all([
    listLeadsWhere(followUpViewQuery(view, now), FOLLOW_UP_VIEW_SORT[view], page, LEADS_PAGE_SIZE),
    getLeadQueueCounts(now),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / LEADS_PAGE_SIZE));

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

      <FilterChips
        label="Follow-up views"
        chips={(Object.keys(VIEW_LABELS) as FollowUpView[]).map((key) => ({
          href: viewHref(key),
          label: VIEW_LABELS[key],
          count: counts.followUps[key],
          active: key === view,
          overdue: key === "overdue" || key === "uncontacted",
        }))}
      />

      <Card className="mt-5 overflow-hidden" as="div">
        <LeadTable
          leads={leads}
          caption={`Follow-ups: ${VIEW_LABELS[view]}`}
          empty={
            <EmptyState
              icon={<FollowUpsIcon className="size-6" />}
              title={EMPTY_LINES[view]}
              action={
                <Link href="/admin/leads" className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                  Open leads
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
