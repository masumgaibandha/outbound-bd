import Link from "next/link";
import type { ReactNode } from "react";

import { adminButtonClass } from "@/components/admin/ui/button";
import { cx } from "@/components/admin/ui/cx";

/**
 * A GET form of list filters: the fields, then Apply and Clear. Filters
 * live in the URL, so every filtered view can be bookmarked and the page
 * stays a server component. Rarely used fields go in `more`, a "More
 * filters" disclosure below the row, which opens itself when one of them is
 * in use (`moreActiveCount`), so a phone sees the list without scrolling
 * past every field first.
 */
export function FilterBar({
  children,
  clearHref,
  submitLabel = "Apply",
  className,
  more,
  moreActiveCount = 0,
}: {
  children: ReactNode;
  clearHref: string;
  submitLabel?: string;
  className?: string;
  more?: ReactNode;
  moreActiveCount?: number;
}) {
  return (
    <form
      method="GET"
      className={cx(
        "grid grid-cols-1 items-end gap-3 rounded-xl border border-hairline bg-surface p-4 shadow-[0_1px_2px_rgba(26,24,21,0.04)] sm:grid-cols-2 lg:flex lg:flex-wrap",
        className,
      )}
    >
      {children}
      <div className="flex items-center gap-2 sm:col-span-2 lg:ml-auto">
        <button
          type="submit"
          className={adminButtonClass({ className: "flex-1 lg:flex-none" })}
        >
          {submitLabel}
        </button>
        <Link
          href={clearHref}
          className={adminButtonClass({ variant: "ghost" })}
        >
          Clear
        </Link>
      </div>
      {more ? (
        <details
          open={moreActiveCount > 0}
          className="group sm:col-span-2 lg:basis-full"
        >
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md text-xs font-semibold text-ink-muted select-none hover:text-ink [&::-webkit-details-marker]:hidden">
            <span
              aria-hidden="true"
              className="inline-block transition-transform group-open:rotate-90"
            >
              ›
            </span>
            More filters{moreActiveCount > 0 ? ` (${moreActiveCount} on)` : ""}
          </summary>
          <div className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap">
            {more}
          </div>
        </details>
      ) : null}
    </form>
  );
}
