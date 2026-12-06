import type { Metadata } from "next";

import { ContentPageHeader } from "@/components/admin/content/content-page-header";
import { PricingEditor } from "@/components/admin/content/pricing-editor";
import { getSiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";

export const metadata: Metadata = {
  title: "Pricing",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PricingContentPage() {
  const view = await getSiteContentAdminView("pricing");

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <ContentPageHeader view={view} />
      <p className="mt-2 max-w-2xl text-xs text-gray-500">
        The comparison table on /pricing and the &ldquo;Included in every plan&rdquo; list are not edited here. If
        you change a plan&apos;s features, check the comparison table still matches.
      </p>
      <PricingEditor
        initialValues={view.values}
        initialVersion={view.version}
        initiallyEdited={view.status !== "default"}
        paths={SITE_CONTENT_REGISTRY.pricing.paths}
      />
    </main>
  );
}
