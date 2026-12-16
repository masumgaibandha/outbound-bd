import Link from "next/link";
import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";

/**
 * A section label on a page: small caps on a hairline rule, with an
 * optional link or note on the right ("View all", a date range). Sections
 * are separated by rules, not boxes.
 */
export function SectionHeading({
  title,
  id,
  action,
  note,
  className,
}: {
  title: ReactNode;
  id?: string;
  /** A link on the right, e.g. `{ href: "/admin/leads", label: "All leads" }`. */
  action?: { href: string; label: string };
  /** Quiet text on the right when there is no link. */
  note?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex items-baseline justify-between gap-4 border-b border-hairline pb-2", className)}>
      <h2 id={id} className="font-sans text-[0.7rem] font-semibold tracking-[0.18em] text-ink uppercase">
        {title}
      </h2>
      {action ? (
        <Link href={action.href} className="text-xs font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline">
          {action.label}
        </Link>
      ) : note ? (
        <span className="text-xs text-ink-muted">{note}</span>
      ) : null}
    </div>
  );
}
