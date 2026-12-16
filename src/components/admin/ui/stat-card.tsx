import Link from "next/link";
import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";

/**
 * One headline figure: a small-caps label over a Playfair number, ruled
 * off with a hairline instead of boxed. `tone="overdue"` turns the number
 * terracotta, for anything that is late; nothing else is ever coloured.
 * With `href` the whole figure links to the list it counts. `testId` goes
 * on the value itself, so a test reads exactly the number shown.
 */
export function StatCard({
  label,
  value,
  hint,
  testId,
  icon,
  href,
  tone = "default",
  emphasis = false,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  testId?: string;
  icon?: ReactNode;
  href?: string;
  tone?: "default" | "overdue";
  /** The figure that matters most on its row: a heavier rule above it. */
  emphasis?: boolean;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-[0.68rem] font-semibold tracking-[0.16em] text-ink-muted uppercase">{label}</span>
        {icon ? <span className={tone === "overdue" ? "text-action" : "text-ink-muted"}>{icon}</span> : null}
      </div>
      <div
        className={cx(
          "mt-2 font-heading text-[1.6rem] leading-none tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-[2rem]",
          tone === "overdue" ? "text-action" : "text-ink",
        )}
        data-testid={testId}
      >
        {value}
      </div>
      {hint ? <div className="mt-2 text-xs leading-relaxed text-ink-muted">{hint}</div> : null}
    </>
  );

  const frame = cx(
    "flex min-w-0 flex-col border-t pt-3 pb-1",
    emphasis ? "border-ink" : "border-hairline",
    className,
  );

  if (href) {
    return (
      <Link
        href={href}
        className={cx(
          frame,
          "group transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink",
        )}
      >
        {body}
      </Link>
    );
  }
  return <div className={frame}>{body}</div>;
}
