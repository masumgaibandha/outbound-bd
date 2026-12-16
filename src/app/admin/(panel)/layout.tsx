import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { signOutAction } from "@/app/admin/(panel)/account/actions";
import { AdminMobileTabs } from "@/components/admin/admin-mobile-tabs";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { SessionExpiredDialog } from "@/components/admin/auth/session-expired";
import { AccountIcon, ExternalIcon, SignOutIcon } from "@/components/admin/ui/icons";
import { Logo } from "@/components/public/logo";
import { getAgencyAdminIdentity, type AgencyAdminIdentity } from "@/lib/agency-admin/admin-auth";
import { ADMIN_PATH_HEADER, adminLoginUrl } from "@/lib/agency-admin/safe-next";

/**
 * Shared shell for every `/admin/**` page: "the operator's desk", a daily
 * briefing for running an outbound agency. Editorial paper and ink: a
 * light canvas-alt sidebar on a hairline rule from `lg` up, a sticky top
 * bar (search placeholder, "+ New", the condensed page title), and a bottom
 * tab bar below `lg`. Terracotta only for the primary action and anything
 * overdue. Fully separate from `/masterclass/admin` (own sign-in, own
 * layout), and it must never load the Meta Pixel or the consent banner:
 * neither is imported anywhere in this tree.
 *
 * Plain Tailwind on the brand tokens rather than more HeroUI components, so
 * the admin adds no HeroUI stylesheets to the CSS every public page loads
 * (see the note at the top of globals.css).
 *
 * This layout is not the auth gate: every page calls `requireAdminPage()`
 * itself (layouts don't re-render on client navigation), and every mutating
 * Server Action re-checks too (`src/lib/agency-admin/authorize.ts`).
 * Signed out, it redirects to the sign-in page; it mounts the in-place
 * "Sign in again" dialog for a session that ends mid-task.
 */
/** Every admin tab reads "<Page> | Outbound BD Admin": pages set only their own name. */
export const metadata: Metadata = {
  title: { template: "%s | Outbound BD Admin", default: "Outbound BD Admin" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const FOOTER_LINK =
  "flex h-9 w-full items-center gap-3 px-3 text-sm text-ink-muted transition-colors hover:text-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink";

/** Account, View site and Sign out (a POST, never a link), under the nav. */
function NavFooter({ identity }: { identity: AgencyAdminIdentity }) {
  return (
    <div className="flex flex-col">
      <Link href="/admin/account" className={FOOTER_LINK}>
        <AccountIcon className="size-[1.05rem]" />
        Account
      </Link>
      <Link href="/" target="_blank" rel="noopener noreferrer" className={FOOTER_LINK}>
        <ExternalIcon className="size-[1.05rem]" />
        View site
      </Link>
      <form action={signOutAction}>
        <button type="submit" className={`${FOOTER_LINK} text-left`}>
          <SignOutIcon className="size-[1.05rem]" />
          Sign out
        </button>
      </form>
      <p className="mt-2 px-3 text-xs text-ink-muted">
        Signed in as <span className="font-medium text-ink">{identity.actor}</span>
      </p>
    </div>
  );
}

export default async function AgencyAdminLayout({ children }: { children: ReactNode }) {
  const identity = await getAgencyAdminIdentity();
  if (!identity) redirect(adminLoginUrl((await headers()).get(ADMIN_PATH_HEADER)));

  const logo = (
    <Link href="/admin" className="flex items-center gap-2.5" aria-label="Today, the admin home">
      <Logo surface="canvas" className="h-7 w-auto" />
      <span className="text-[0.6rem] font-semibold tracking-[0.18em] text-ink-muted uppercase">Admin</span>
    </Link>
  );
  // The top bar's logo, below `lg`. On a phone the full lockup plus "Admin"
  // (about 200px) left no room for Search and "+ New" in 360px, so the bar
  // pushed the whole page sideways: below `sm` it is the mark alone.
  const topBarLogo = (
    <Link href="/admin" className="flex items-center gap-2.5" aria-label="Today, the admin home">
      <Logo surface="canvas" variant="mark" className="size-8 sm:hidden" />
      <Logo surface="canvas" className="hidden h-7 w-auto sm:block" />
      <span className="hidden text-[0.6rem] font-semibold tracking-[0.18em] text-ink-muted uppercase sm:inline">Admin</span>
    </Link>
  );

  return (
    <div
      data-admin-shell=""
      className="min-h-screen bg-canvas font-sans text-ink tabular-nums lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]"
    >
      {/* The column stretches with the grid row, so its rule runs the full page
          height; its contents stay pinned to the viewport (sticky, one
          screen tall, nav scrolls on its own). */}
      <aside className="hidden border-r border-hairline bg-canvas-alt lg:block" data-testid="admin-sidebar">
        <div className="sticky top-0 flex h-screen flex-col px-3 py-6">
          <div className="px-3">{logo}</div>
          <div className="mt-9 flex-1 overflow-y-auto">
            <AdminNav />
          </div>
          <div className="border-t border-hairline pt-3">
            <NavFooter identity={identity} />
          </div>
        </div>
      </aside>

      <div className="min-w-0 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <AdminTopBar logo={topBarLogo} />
        {/* Before the page, so its listener is in place before any page effect asks for it. */}
        <SessionExpiredDialog />
        {children}
      </div>

      <AdminMobileTabs footer={<NavFooter identity={identity} />} />
    </div>
  );
}
