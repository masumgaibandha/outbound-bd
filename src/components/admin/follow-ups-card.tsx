import Link from "next/link";

import { FollowUpDate, StageBadge } from "@/components/admin/leads/stage-badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { CalendarIcon } from "@/components/admin/ui/icons";
import { Card, CardHeader } from "@/components/admin/ui/page";
import type { LeadListRow } from "@/lib/agency-admin/leads-repository";

/** The dashboard's work list: open leads whose follow-up is due today or overdue, oldest first. */
export function FollowUpsCard({ leads, totalCount }: { leads: LeadListRow[]; totalCount: number }) {
  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Today's follow-ups"
        description="Open leads due today or overdue, oldest first."
        actions={
          totalCount > leads.length ? (
            <Link href="/admin/leads?followUp=today&sort=follow-up" className="text-xs font-medium text-action hover:underline">
              See all {totalCount}
            </Link>
          ) : null
        }
      />
      {leads.length === 0 ? (
        <EmptyState
          compact
          icon={<CalendarIcon />}
          title="Nothing due today."
          description="Set a follow-up date on a lead and it shows up here on the day."
          action={
            <Link href="/admin/leads/board" className={adminButtonClass({ variant: "secondary", size: "sm" })}>
              Open the pipeline
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-hairline" data-testid="follow-ups">
          {leads.map((lead) => (
            <li key={lead.id}>
              <Link
                href={`/admin/leads/${lead.id}`}
                className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-canvas"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{lead.name}</span>
                  <span className="block truncate text-xs text-ink-muted">{lead.company ?? lead.domain ?? lead.email}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <FollowUpDate at={lead.nextFollowUpAt} />
                  <StageBadge status={lead.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
