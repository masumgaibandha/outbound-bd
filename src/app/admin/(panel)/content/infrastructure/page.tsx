import type { Metadata } from "next";

import { ContentPageHeader } from "@/components/admin/content/content-page-header";
import { InfrastructureEditor } from "@/components/admin/content/infrastructure-editor";
import { WorkspaceCapacityCard } from "@/components/admin/workspace-capacity-card";
import { AdminPage } from "@/components/admin/ui/page";
import { computeWorkspaceCapacity } from "@/lib/infrastructure/capacity";
import { getWorkspaceUsage } from "@/lib/infrastructure/capacity-repository";
import { getSiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Cold email infrastructure",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function InfrastructureContentPage() {
  await requireAdminPage();
  const [view, usage] = await Promise.all([getSiteContentAdminView("infrastructure"), getWorkspaceUsage()]);
  const capacity = computeWorkspaceCapacity(view.values, usage);

  return (
    <AdminPage>
      <ContentPageHeader view={view} />
      <div className="mb-6">
        <WorkspaceCapacityCard capacity={capacity} />
      </div>
      <InfrastructureEditor
        initialValues={view.values}
        initialVersion={view.version}
        initiallyEdited={view.status !== "default"}
        paths={SITE_CONTENT_REGISTRY.infrastructure.paths}
      />
    </AdminPage>
  );
}
