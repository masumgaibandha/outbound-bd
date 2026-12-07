import Link from "next/link";

import { adminButtonClass } from "@/components/admin/ui/button";

/** "Page 2 of 5" with Previous/Next links. Renders nothing for a single page. */
export function Pagination({
  page,
  totalPages,
  hrefForPage,
}: {
  page: number;
  totalPages: number;
  hrefForPage: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-hairline px-5 py-3">
      <span className="text-sm text-ink-muted">
        Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={hrefForPage(page - 1)} className={adminButtonClass({ variant: "secondary", size: "sm" })}>
            Previous
          </Link>
        ) : null}
        {page < totalPages ? (
          <Link href={hrefForPage(page + 1)} className={adminButtonClass({ variant: "secondary", size: "sm" })}>
            Next
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
