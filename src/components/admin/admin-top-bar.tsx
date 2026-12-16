import type { ReactNode } from "react";

import { NewMenu } from "@/components/admin/new-menu";
import { SearchIcon } from "@/components/admin/ui/icons";
import { PAGE_TITLE_SLOT_ID } from "@/components/admin/ui/page-header";

/**
 * The sticky bar over every `/admin` page: the logo (below `lg`, where the
 * sidebar is hidden), the slot a scrolled-away page header condenses into,
 * a placeholder for search, and "+ New".
 *
 * Search is a visible, disabled slot only: there is no search logic yet.
 * While the condensed page title is showing, the slot hides the search
 * placeholder to make room.
 */
export function AdminTopBar({ logo }: { logo: ReactNode }) {
  return (
    <div className="group/topbar sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-hairline bg-canvas/95 px-4 backdrop-blur sm:px-6 lg:px-10">
      <div className="shrink-0 lg:hidden">{logo}</div>
      <div id={PAGE_TITLE_SLOT_ID} className="flex min-w-0 flex-1 items-center" />
      <div className="hidden w-full max-w-xs items-center gap-2 rounded-md border border-dashed border-hairline px-3 py-1.5 text-sm text-ink-muted/80 group-has-[[data-condensed-title]]/topbar:hidden md:flex">
        <SearchIcon className="size-4 shrink-0" />
        <label htmlFor="admin-search" className="sr-only">
          Search
        </label>
        <input
          id="admin-search"
          type="search"
          disabled
          placeholder="Search is coming soon"
          className="w-full min-w-0 bg-transparent placeholder:text-ink-muted/70 disabled:cursor-not-allowed"
        />
      </div>
      <NewMenu />
    </div>
  );
}
