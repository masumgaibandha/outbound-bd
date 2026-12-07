import Link from "next/link";

import { STATUS_LABELS, STATUS_VALUES } from "@/lib/agency-admin/labels";
import type { InquiryStatus } from "@/lib/models/inquiry";

/**
 * Leads per stage as horizontal bars: one hue, length is the count, the
 * number is written beside every bar. Each row links to the leads list
 * filtered to that stage.
 */
export function PipelineStages({ counts }: { counts: Partial<Record<InquiryStatus, number>> }) {
  const max = Math.max(1, ...STATUS_VALUES.map((status) => counts[status] ?? 0));

  return (
    <ul className="flex flex-col gap-1">
      {STATUS_VALUES.map((status) => {
        const count = counts[status] ?? 0;
        const closed = status === "WON" || status === "LOST";
        return (
          <li key={status}>
            <Link
              href={`/admin/leads?status=${status}`}
              className="group grid grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-canvas"
            >
              <span className="truncate text-sm text-ink">{STATUS_LABELS[status]}</span>
              <span className="h-2 overflow-hidden rounded-full bg-canvas-alt">
                <span
                  className={`block h-full rounded-full ${
                    status === "WON" ? "bg-success" : closed ? "bg-ink-muted/40" : "bg-action"
                  }`}
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </span>
              <span className="text-right text-sm font-semibold text-ink tabular-nums">{count}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
