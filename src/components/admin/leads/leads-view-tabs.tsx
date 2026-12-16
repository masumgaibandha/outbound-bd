import Link from "next/link";

import { cx } from "@/components/admin/ui/cx";
import { BoardIcon, LeadsIcon } from "@/components/admin/ui/icons";

/**
 * Table / Board switch at the top of both lead views. Below `sm` the words
 * are visually hidden (still read out), so the switch, "Add lead" and
 * "More" share one row on a phone; each segment stays a 40px target.
 */
export function LeadsViewTabs({ active }: { active: "table" | "board" }) {
  const tab = (key: "table" | "board", href: string, label: string, Icon: typeof LeadsIcon) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={cx(
        "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium max-sm:h-9 max-sm:px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
        active === key ? "bg-surface text-ink ring-1 ring-hairline" : "text-ink-muted hover:text-ink",
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="max-sm:sr-only">{label}</span>
    </Link>
  );

  return (
    <nav aria-label="Lead views" className="inline-flex shrink-0 rounded-lg bg-canvas-alt p-0.5 sm:p-1">
      {tab("table", "/admin/leads", "Table", LeadsIcon)}
      {tab("board", "/admin/leads/board", "Board", BoardIcon)}
    </nav>
  );
}
