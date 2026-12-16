import type { Metadata } from "next";

import { SessionList, type SessionRow } from "@/components/admin/auth/session-list";
import { MainSection } from "@/components/admin/ui/detail-layout";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { AccountIcon } from "@/components/admin/ui/icons";
import { AdminPage, PageHeader } from "@/components/admin/ui/page";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { getCurrentAdminSession, listActiveAdminSessions } from "@/lib/agency-admin/session";
import { describeUserAgent } from "@/lib/agency-admin/user-agent";

export const metadata: Metadata = { title: "Account", robots: { index: false, follow: false } };

const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDhaka(date: Date): string {
  return DATE_TIME.format(date);
}

/** The signed-in browsers, with sign-out per browser and everywhere. */
export default async function AdminAccountPage() {
  const identity = await requireAdminPage();
  const [sessions, current] = await Promise.all([listActiveAdminSessions(), getCurrentAdminSession()]);
  const rows: SessionRow[] = sessions.map((session) => ({
    id: session.id,
    device: describeUserAgent(session.userAgent),
    country: session.country,
    signedIn: formatDhaka(session.createdAt),
    lastActive: formatDhaka(session.lastSeenAt),
    ends: formatDhaka(session.expiresAt),
    persistent: session.persistent,
    current: session.id === current?.id,
  }));

  return (
    <AdminPage width="narrow">
      <PageHeader
        title="Account"
        description={`Signed in as ${identity.actor}. Times are Dhaka time.`}
      />
      <MainSection title="Signed-in browsers" id="browsers" note={`${rows.length} signed in`}>
        <p className="-mt-1 mb-2 text-sm text-ink-muted">
          Sign out any browser you don&apos;t recognize. A new password (a new ADMIN_PASSWORD_HASH) signs out all of them.
        </p>
        {rows.length > 0 ? (
          <SessionList sessions={rows} />
        ) : (
          <EmptyState compact icon={<AccountIcon className="size-6" />} title="No browser is signed in." />
        )}
      </MainSection>
    </AdminPage>
  );
}
