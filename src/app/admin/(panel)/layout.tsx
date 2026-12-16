import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { signOutAction } from "@/app/admin/(panel)/account/actions";
import { AdminMobileBar } from "@/components/admin/admin-mobile-bar";
import { AdminNav } from "@/components/admin/admin-nav";
import { SessionExpiredDialog } from "@/components/admin/auth/session-expired";
import { ExternalIcon } from "@/components/admin/ui/icons";
import { Logo } from "@/components/public/logo";
import { getAgencyAdminIdentity, type AgencyAdminIdentity } from "@/lib/agency-admin/admin-auth";
import { getAdminAuthMode } from "@/lib/agency-admin/env";
import { ADMIN_PATH_HEADER, adminLoginUrl } from "@/lib/agency-admin/safe-next";

/**
 * Shared shell for every `/admin/**` page — the agency admin (leads/CRM,
 * clients, payments, site content, blog). Fully separate from
 * `/masterclass/admin` (own credentials, own layout, own rate-limit scope —
 * see CLAUDE.md's "Round 4A" note), and must never load the Meta Pixel or
 * the consent banner — neither is imported anywhere in this tree.
 *
 * Styled with the brand tokens and the shared `src/components/admin/ui`
 * kit: an ink sidebar from `lg` up, a top bar with a slide-out drawer below
 * it. Plain Tailwind on the tokens rather than more HeroUI components, so
 * the admin adds no HeroUI stylesheets to the CSS every public page loads
 * (see the note at the top of globals.css).
 *
 * This layout is not the auth gate: every page calls `requireAdminPage()`
 * itself (layouts don't re-render on client navigation), and every mutating
 * Server Action re-checks too (`src/lib/agency-admin/authorize.ts`). In
 * basic mode it still shows the old "Not authorized" notice; with the
 * sign-in page on it redirects to it, and mounts the in-place "Sign in
 * again" dialog for a session that ends mid-task.
 */
export const metadata: Metadata = {
  title: "Agency Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function NotAuthorized() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 font-sans">
      <div className="w-full max-w-sm rounded-xl border border-hairline bg-surface p-8 text-center shadow-sm">
        <h1 className="text-xl text-ink">Not authorized</h1>
        <p className="mt-2 text-sm text-ink-muted">Sign in with valid admin credentials to view this page.</p>
      </div>
    </main>
  );
}

const FOOTER_LINK =
  "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-on-dark-muted transition-colors hover:bg-white/5 hover:text-on-dark";

function SidebarFooter({ identity, showAccount }: { identity: AgencyAdminIdentity; showAccount: boolean }) {
  return (
    <div className="flex flex-col gap-1 text-xs">
      {showAccount ? (
        <Link href="/admin/account" className={FOOTER_LINK}>
          Account
        </Link>
      ) : null}
      <Link
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className={FOOTER_LINK}
      >
        <ExternalIcon className="size-4" />
        View site
      </Link>
      {identity.via === "session" ? (
        <form action={signOutAction}>
          <button type="submit" className={`${FOOTER_LINK} w-full text-left`}>
            Sign out
          </button>
        </form>
      ) : null}
      <p className="mt-2 px-3 text-on-dark-muted/80">
        Signed in as <span className="font-medium text-on-dark">{identity.actor}</span>
      </p>
    </div>
  );
}

export default async function AgencyAdminLayout({ children }: { children: ReactNode }) {
  const mode = getAdminAuthMode();
  const identity = await getAgencyAdminIdentity();
  if (!identity) {
    if (mode === "basic") return <NotAuthorized />;
    redirect(adminLoginUrl((await headers()).get(ADMIN_PATH_HEADER)));
  }

  const logo = (
    <Link href="/admin" className="flex items-center gap-2.5" aria-label="Admin dashboard">
      <Logo surface="dark" className="h-7 w-auto" />
      <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[0.6rem] font-semibold tracking-[0.14em] text-on-dark-muted uppercase">
        Admin
      </span>
    </Link>
  );

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* The ink column stretches with the grid row, so it runs the full page
          height however long the page is; its contents stay pinned to the
          viewport (sticky, one screen tall, nav scrolls on its own). */}
      <aside className="hidden bg-ink lg:block" data-testid="admin-sidebar">
        <div className="sticky top-0 flex h-screen flex-col px-5 py-6">
          {logo}
          <div className="mt-10 flex-1 overflow-y-auto">
            <AdminNav />
          </div>
          <div className="border-t border-white/10 pt-4">
            <SidebarFooter identity={identity} showAccount={mode !== "basic"} />
          </div>
        </div>
      </aside>

      <AdminMobileBar logo={logo} footer={<SidebarFooter identity={identity} showAccount={mode !== "basic"} />} />

      {/* Before the page, so its listener is in place before any page effect asks for it. */}
      {mode === "basic" ? null : <SessionExpiredDialog />}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
