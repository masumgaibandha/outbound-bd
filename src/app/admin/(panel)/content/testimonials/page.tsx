import type { Metadata } from "next";

import { ContentPageHeader } from "@/components/admin/content/content-page-header";
import { AdminPage } from "@/components/admin/ui/page";
import { TestimonialsEditor } from "@/components/admin/content/testimonials-editor";
import { AGENCY_FEATURED_TESTIMONIAL_IDS } from "@/components/agencies/agency-proof-section";
import { HOME_TESTIMONIALS } from "@/components/public/home-copy";
import { getSiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Testimonials",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Where code features each testimonial, so the editor can say so before one is hidden. */
function featuredOn(): Record<string, string[]> {
  const places: Record<string, string[]> = {};
  const add = (ids: readonly string[], place: string) => {
    for (const id of ids) (places[id] ??= []).push(place);
  };
  add(HOME_TESTIMONIALS.ids, "Home and founder page");
  add(AGENCY_FEATURED_TESTIMONIAL_IDS, "/agencies");
  return places;
}

export default async function TestimonialsContentPage() {
  await requireAdminPage();
  const view = await getSiteContentAdminView("testimonials");

  return (
    <AdminPage>
      <ContentPageHeader view={view} />
      <TestimonialsEditor
        initialValues={view.values}
        initialVersion={view.version}
        initiallyEdited={view.status !== "default"}
        paths={SITE_CONTENT_REGISTRY.testimonials.paths}
        featuredOn={featuredOn()}
      />
    </AdminPage>
  );
}
