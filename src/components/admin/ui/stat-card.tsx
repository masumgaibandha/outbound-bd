import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";

/**
 * One headline figure. `testId` goes on the value itself, so a test reads
 * exactly the number shown.
 */
export function StatCard({
  label,
  value,
  hint,
  testId,
  icon,
  emphasis = false,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  testId?: string;
  icon?: ReactNode;
  /** The one figure on a row that matters most: dark ink card. */
  emphasis?: boolean;
}) {
  return (
    <div
      className={cx(
        "flex min-w-0 flex-col rounded-xl border p-5 shadow-[0_1px_2px_rgba(26,24,21,0.04)]",
        emphasis ? "border-ink bg-ink text-on-dark" : "border-hairline bg-surface text-ink",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cx("text-xs font-medium", emphasis ? "text-on-dark-muted" : "text-ink-muted")}>{label}</span>
        {icon ? <span className={emphasis ? "text-action-dark" : "text-action"}>{icon}</span> : null}
      </div>
      <div className="mt-3 font-heading text-3xl leading-none font-bold tracking-tight tabular-nums" data-testid={testId}>
        {value}
      </div>
      {hint ? (
        <div className={cx("mt-2 text-xs", emphasis ? "text-on-dark-muted" : "text-ink-muted")}>{hint}</div>
      ) : null}
    </div>
  );
}
