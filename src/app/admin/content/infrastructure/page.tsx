import type { Metadata } from "next";

import { ContentPageHeader } from "@/components/admin/content/content-page-header";
import { InfrastructureEditor } from "@/components/admin/content/infrastructure-editor";
import { AdminPage } from "@/components/admin/ui/page";
import { getSiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";

export const metadata: Metadata = {
  title: "Cold email infrastructure",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function InfrastructureContentPage() {
  const view = await getSiteContentAdminView("infrastructure");

  return (
    <AdminPage>
      <ContentPageHeader view={view} />
      <InfrastructureEditor
        initialValues={view.values}
        initialVersion={view.version}
        initiallyEdited={view.status !== "default"}
        paths={SITE_CONTENT_REGISTRY.infrastructure.paths}
      />
    </AdminPage>
  );
}
