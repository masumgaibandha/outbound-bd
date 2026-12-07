import Link from "next/link";
import type { ReactNode } from "react";

import { adminButtonClass } from "@/components/admin/ui/button";
import { cx } from "@/components/admin/ui/cx";

/**
 * A GET form of list filters: the fields, then Apply and Clear. Filters
 * live in the URL, so every filtered view can be bookmarked and the page
 * stays a server component.
 */
export function FilterBar({
  children,
  clearHref,
  submitLabel = "Apply",
  className,
}: {
  children: ReactNode;
  clearHref: string;
  submitLabel?: string;
  className?: string;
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
        <button type="submit" className={adminButtonClass({ className: "flex-1 lg:flex-none" })}>
          {submitLabel}
        </button>
        <Link href={clearHref} className={adminButtonClass({ variant: "ghost" })}>
          Clear
        </Link>
      </div>
    </form>
  );
}
