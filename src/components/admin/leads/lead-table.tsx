import Link from "next/link";
import type { ReactNode } from "react";

import { FollowUpDate, StageBadge } from "@/components/admin/leads/stage-badge";
import { DataTable, type DataTableColumn } from "@/components/admin/ui/data-table";
import { formatDhakaDateOnly } from "@/lib/agency-admin/format-date";
import { CHANNEL_LABELS, SOURCE_LABELS, isClosedStatus, serviceOrNeedLabel } from "@/lib/agency-admin/labels";
import type { LeadListRow } from "@/lib/agency-admin/leads-repository";

/**
 * The lead table's columns, shared by Leads and the queue views built on
 * it (Follow-ups, Inbox orders, Free tools), so a lead reads the same
 * everywhere: name and company, stage as a dot and label, follow-up,
 * channel, email, interest, date added.
 */
export const LEAD_COLUMNS: DataTableColumn<LeadListRow>[] = [
  {
    key: "name",
    header: "Lead",
    primary: true,
    cell: (lead) => (
      <div className="min-w-0">
        <Link
          href={`/admin/leads/${lead.id}`}
          className="font-semibold text-ink underline-offset-4 hover:underline"
        >
          {lead.name}
        </Link>
        <p className="truncate text-xs text-ink-muted">
          {lead.company ?? lead.domain ?? lead.email}
        </p>
      </div>
    ),
  },
  {
    key: "stage",
    header: "Stage",
    cell: (lead) => <StageBadge status={lead.status} />,
  },
  {
    key: "followUp",
    header: "Follow-up",
    cell: (lead) => (
      <FollowUpDate
        at={lead.nextFollowUpAt}
        closed={isClosedStatus(lead.status)}
      />
    ),
  },
  {
    key: "channel",
    header: "Channel",
    cell: (lead) => (
      <span className="text-ink-muted">
        {CHANNEL_LABELS[lead.channel] ?? lead.channel}
        {lead.channel === "website-form" ? (
          <span className="block text-xs text-ink-muted/80">
            {SOURCE_LABELS[lead.source] ?? lead.source}
          </span>
        ) : null}
      </span>
    ),
  },
  {
    key: "email",
    header: "Email",
    cell: (lead) => <span className="text-ink-muted">{lead.email}</span>,
    hideOnMobile: true,
  },
  {
    key: "interest",
    header: "Interest",
    cell: (lead) => (
      <span className="text-ink-muted">
        {serviceOrNeedLabel(lead.source, lead.service, lead.need)}
      </span>
    ),
    hideOnMobile: true,
  },
  {
    key: "created",
    header: "Added",
    cell: (lead) => (
      <span className="whitespace-nowrap text-ink-muted">
        {formatDhakaDateOnly(lead.createdAt)}
      </span>
    ),
  },
];

/** A lead table with no paging of its own: the queue pages add `Pagination` under it. A row click opens the lead. */
export function LeadTable({ leads, caption, empty }: { leads: LeadListRow[]; caption: string; empty: ReactNode }) {
  return (
    <DataTable
      columns={LEAD_COLUMNS}
      rows={leads}
      rowKey={(lead) => lead.id}
      rowHref={(lead) => `/admin/leads/${lead.id}`}
      caption={caption}
      minWidthClass="md:min-w-[960px]"
      empty={empty}
    />
  );
}
