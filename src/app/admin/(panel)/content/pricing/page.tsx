import type { Metadata } from "next";

import { ContentPageHeader } from "@/components/admin/content/content-page-header";
import { AdminPage } from "@/components/admin/ui/page";
import { PricingEditor } from "@/components/admin/content/pricing-editor";
import { getSiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Pricing",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PricingContentPage() {
  await requireAdminPage();
  const view = await getSiteContentAdminView("pricing");

  return (
    <AdminPage width="wide">
      <ContentPageHeader view={view} />
      <p className="-mt-3 mb-5 max-w-2xl text-xs leading-relaxed text-ink-muted">
        The comparison table on /pricing and the &ldquo;Included in every plan&rdquo; list are not edited here. If
        you change a plan&apos;s features, check the comparison table still matches.
      </p>
      <PricingEditor
        initialValues={view.values}
        initialVersion={view.version}
        initiallyEdited={view.status !== "default"}
        paths={SITE_CONTENT_REGISTRY.pricing.paths}
      />
    </AdminPage>
  );
}
