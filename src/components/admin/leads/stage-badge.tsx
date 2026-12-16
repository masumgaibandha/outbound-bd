import type { BadgeTone } from "@/components/admin/ui/badge";
import { cx } from "@/components/admin/ui/cx";
import { CalendarIcon } from "@/components/admin/ui/icons";
import { formatDhakaShortDate } from "@/lib/agency-admin/format-date";
import { followUpState } from "@/lib/agency-admin/follow-up";
import { STATUS_LABELS } from "@/lib/agency-admin/labels";
import type { InquiryStatus } from "@/lib/models/inquiry";

/** One tone per pipeline stage, warming up as a lead gets closer to Won. Shared by the table, the board and the detail page. */
export const STAGE_TONES: Record<InquiryStatus, BadgeTone> = {
  NEW: "neutral",
  CONTACTED: "accent",
  REPLIED: "action",
  CALL_BOOKED: "dark",
  PROPOSAL_SENT: "solid",
  WON: "success",
  LOST: "muted",
};

/**
 * One dot colour per stage, shared by the tables, the board's column
 * headers and the Today pipeline chart. Ink and olive warm toward Won;
 * terracotta stays reserved for the primary action and anything overdue.
 */
export const STAGE_DOT_CLASSES: Record<InquiryStatus, string> = {
  NEW: "bg-on-dark-muted",
  CONTACTED: "bg-accent-ink/45",
  REPLIED: "bg-accent-ink/75",
  CALL_BOOKED: "bg-ink-muted",
  PROPOSAL_SENT: "bg-ink",
  WON: "bg-success",
  LOST: "bg-hairline ring-1 ring-inset ring-on-dark-muted",
};

/** A stage as a coloured dot plus its label: the label always carries the meaning. */
export function StageBadge({ status, className }: { status: InquiryStatus; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 text-sm whitespace-nowrap text-ink", className)}>
      <span aria-hidden="true" className={cx("size-2 shrink-0 rounded-full", STAGE_DOT_CLASSES[status] ?? "bg-hairline")} />
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

/** Overdue is the one terracotta state; due today is ink and bold. */
const FOLLOW_UP_CLASSES = {
  overdue: "text-action font-semibold",
  today: "text-ink font-semibold",
  upcoming: "text-ink-muted",
} as const;

const FOLLOW_UP_PREFIX = { overdue: "Overdue · ", today: "Today · ", upcoming: "" } as const;

/** "Overdue · Dec 2" in terracotta, "Today · Dec 7" in bold ink, plain date otherwise. Words, not only color. */
export function FollowUpDate({ at, closed = false, className }: { at?: Date | string; closed?: boolean; className?: string }) {
  if (!at) return <span className={cx("text-ink-muted/70", className)}>None</span>;
  const state = closed ? "upcoming" : followUpState(at);
  return (
    <span className={cx("inline-flex items-center gap-1 text-xs whitespace-nowrap", FOLLOW_UP_CLASSES[state], className)}>
      <CalendarIcon className="size-3.5" />
      {FOLLOW_UP_PREFIX[state]}
      {formatDhakaShortDate(at)}
    </span>
  );
}
