import type { ReactNode } from "react";

import { CommandPalette } from "@/components/admin/command-palette";
import { NewMenu } from "@/components/admin/new-menu";
import { PAGE_TITLE_SLOT_ID } from "@/components/admin/ui/page-header";

/**
 * The sticky bar over every `/admin` page: the logo (below `lg`, where the
 * sidebar is hidden), the slot a scrolled-away page header condenses into,
 * global search (`CommandPalette`: a button, and Ctrl+K or Cmd+K), and
 * "+ New". While the condensed page title is showing, search shrinks to
 * its icon to make room. Below `sm` the logo is the mark alone, so the row
 * fits a 360px phone with 16px on each side
 * (`tests/visual/admin-viewport.test.tsx` checks every page).
 */
export function AdminTopBar({ logo }: { logo: ReactNode }) {
  return (
    <div className="group/topbar sticky top-0 z-30 flex h-14 min-w-0 items-center gap-3 border-b border-hairline bg-canvas/95 px-4 backdrop-blur sm:px-6 lg:px-10">
      <div className="shrink-0 lg:hidden">{logo}</div>
      <div id={PAGE_TITLE_SLOT_ID} className="flex min-w-0 flex-1 items-center" />
      <CommandPalette />
      <NewMenu />
    </div>
  );
}
