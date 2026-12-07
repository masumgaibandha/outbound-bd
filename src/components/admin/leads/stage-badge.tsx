import { Badge, type BadgeTone } from "@/components/admin/ui/badge";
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

/** The matching dot colour for board column headers. */
export const STAGE_DOT_CLASSES: Record<InquiryStatus, string> = {
  NEW: "bg-ink-muted/50",
  CONTACTED: "bg-accent-ink/70",
  REPLIED: "bg-action/60",
  CALL_BOOKED: "bg-ink",
  PROPOSAL_SENT: "bg-action",
  WON: "bg-success",
  LOST: "bg-hairline",
};

export function StageBadge({ status }: { status: InquiryStatus }) {
  return <Badge tone={STAGE_TONES[status] ?? "neutral"}>{STATUS_LABELS[status] ?? status}</Badge>;
}

const FOLLOW_UP_CLASSES = {
  overdue: "text-error font-semibold",
  today: "text-action font-semibold",
  upcoming: "text-ink-muted",
} as const;

const FOLLOW_UP_PREFIX = { overdue: "Overdue · ", today: "Today · ", upcoming: "" } as const;

/** "Today · Dec 7" in terracotta, "Overdue · Dec 2" in crimson, plain date otherwise. Words, not only colour. */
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
