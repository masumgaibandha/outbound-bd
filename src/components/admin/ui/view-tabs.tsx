import Link from "next/link";

import { cx } from "@/components/admin/ui/cx";

export interface ViewTab {
  href: string;
  label: string;
  count?: number;
  active?: boolean;
  /** Terracotta count, for a view of things that are late. */
  overdue?: boolean;
}

/**
 * Saved views of one list, as tabs on a hairline rule: each tab is a URL,
 * so a view can be bookmarked and the page stays a server component. The
 * active tab is ink with an ink underline; a late count is terracotta. On a
 * narrow screen the strip scrolls on its own, never the page.
 */
export function ViewTabs({ tabs, label, className }: { tabs: ViewTab[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cx("-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)}>
      <ul className="flex min-w-max gap-5 border-b border-hairline">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cx(
                "-mb-px inline-flex h-10 items-center gap-2 border-b-2 text-sm whitespace-nowrap transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                tab.active
                  ? "border-ink font-semibold text-ink"
                  : "border-transparent text-ink-muted hover:border-hairline hover:text-ink",
              )}
            >
              {tab.label}
              {tab.count !== undefined ? (
                <span
                  className={cx(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    tab.overdue && tab.count > 0 ? "font-semibold text-action" : tab.active ? "bg-canvas-alt text-ink" : "text-ink-muted",
                  )}
                >
                  {tab.count}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
