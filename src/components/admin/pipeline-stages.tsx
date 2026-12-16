import { BarList } from "@/components/admin/charts";
import { STATUS_LABELS, STATUS_VALUES } from "@/lib/agency-admin/labels";
import type { InquiryStatus } from "@/lib/models/inquiry";

/**
 * Leads per stage as horizontal bars in Ink (Won and Lost lighter, since
 * they are closed), the number beside every bar. Each row links to the
 * leads list filtered to that stage.
 */
export function PipelineStages({ counts }: { counts: Partial<Record<InquiryStatus, number>> }) {
  return (
    <BarList
      caption="Leads by stage"
      data={STATUS_VALUES.map((status) => ({
        key: status,
        label: STATUS_LABELS[status],
        value: counts[status] ?? 0,
        href: `/admin/leads?status=${status}`,
        muted: status === "WON" || status === "LOST",
      }))}
    />
  );
}
