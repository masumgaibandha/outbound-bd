import type { Metadata } from "next";

import { ContentPageHeader } from "@/components/admin/content/content-page-header";
import { AdminPage } from "@/components/admin/ui/page";
import { FounderStatsEditor } from "@/components/admin/content/founder-stats-editor";
import { getSiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Founder stats",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function FounderStatsContentPage() {
  await requireAdminPage();
  const view = await getSiteContentAdminView("founder-stats");

  return (
    <AdminPage>
      <ContentPageHeader view={view} />
      <FounderStatsEditor
        initialValues={view.values}
        defaults={view.defaults}
        initialVersion={view.version}
        initiallyEdited={view.status !== "default"}
        paths={SITE_CONTENT_REGISTRY["founder-stats"].paths}
      />
    </AdminPage>
  );
}
