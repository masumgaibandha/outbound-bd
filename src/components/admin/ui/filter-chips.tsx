import Link from "next/link";

import { cx } from "@/components/admin/ui/cx";

export interface FilterChip {
  href: string;
  label: string;
  /** Shown after the label, e.g. how many leads the view holds. */
  count?: number;
  active?: boolean;
  /** Terracotta count, for a view of things that are late. */
  overdue?: boolean;
}

/**
 * Quick views of one list as a row of links: each chip is a URL, so a view
 * can be bookmarked and the page stays a server component. The active chip
 * is ink; a late count is terracotta.
 */
export function FilterChips({ chips, label, className }: { chips: FilterChip[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cx("flex flex-wrap gap-2", className)}>
      {chips.map((chip) => (
        <Link
          key={chip.href}
          href={chip.href}
          aria-current={chip.active ? "page" : undefined}
          className={cx(
            "inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
            chip.active
              ? "border-ink bg-ink font-medium text-on-dark"
              : "border-hairline bg-surface text-ink-muted hover:border-ink-muted/50 hover:text-ink",
          )}
        >
          {chip.label}
          {chip.count !== undefined ? (
            <span
              className={cx(
                "tabular-nums",
                chip.active ? "text-on-dark-muted" : chip.overdue && chip.count > 0 ? "font-semibold text-action" : "",
              )}
            >
              {chip.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
