import type { Metadata } from "next";

import { CreateClientForm } from "@/components/admin/create-client-form";
import { FormSection } from "@/components/admin/ui/form";
import { AdminPage, PageHeader } from "@/components/admin/ui/page";
import { suggestedMonthlyCentsByPlan } from "@/lib/agency-admin/suggested-monthly-price";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { resolvePricing } from "@/lib/site-content/pricing";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Add client",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Standalone client creation — no `sourceInquiryId` — for a client who came from a referral, LinkedIn, or cold email rather than through the website. The WON-lead conversion form on a lead's detail page is the other entry point into `createClientAction`; both share this same form component. */
export default async function NewClientPage() {
  await requireAdminPage();
  const { managedPlans } = resolvePricing(await getSiteContent("pricing"));

  return (
    <AdminPage width="narrow">
      <PageHeader
        title="Add client"
        description="For a client who didn't come through a lead (referral, LinkedIn, cold email). If they're a lead, mark the lead Won and create the client from its page instead, so the two stay linked."
        back={{ href: "/admin/clients", label: "Clients" }}
      />
      <FormSection
        title="Client details"
        description="The plan's price fills in the monthly amount. Type the agreed amount if it differs."
      >
        <CreateClientForm
          sourceInquiryId={null}
          suggestedMonthlyCents={suggestedMonthlyCentsByPlan(managedPlans)}
          navigateOnSuccess
        />
      </FormSection>
    </AdminPage>
  );
}
