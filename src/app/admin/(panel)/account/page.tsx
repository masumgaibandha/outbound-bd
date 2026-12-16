import type { Metadata } from "next";

import { SessionList, type SessionRow } from "@/components/admin/auth/session-list";
import { AdminPage, Card, CardBody, CardHeader, PageHeader } from "@/components/admin/ui/page";
import { getAdminAuthMode } from "@/lib/agency-admin/env";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { getCurrentAdminSession, listActiveAdminSessions } from "@/lib/agency-admin/session";
import { describeUserAgent } from "@/lib/agency-admin/user-agent";

export const metadata: Metadata = { title: "Account | Agency Admin" };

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
  const mode = getAdminAuthMode();

  if (mode === "basic") {
    return (
      <AdminPage width="narrow">
        <PageHeader title="Account" />
        <Card>
          <CardBody>
            <p className="text-sm text-ink-muted">
              Sessions and sign-out are available once the sign-in page is on.
            </p>
          </CardBody>
        </Card>
      </AdminPage>
    );
  }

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
        description={
          identity.via === "basic"
            ? "You're signed in with the browser sign-in."
            : `Signed in as ${identity.actor}. Times are Dhaka time.`
        }
      />
      <Card>
        <CardHeader
          title="Signed-in browsers"
          description="Sign out any browser you don't recognise. A new password (a new ADMIN_PASSWORD_HASH) signs out all of them."
        />
        {rows.length > 0 ? (
          <SessionList sessions={rows} />
        ) : (
          <CardBody>
            <p className="text-sm text-ink-muted">No browser is signed in with the sign-in page.</p>
          </CardBody>
        )}
      </Card>
    </AdminPage>
  );
}
