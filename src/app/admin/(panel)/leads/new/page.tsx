import type { Metadata } from "next";

import { NewLeadForm } from "@/components/admin/leads/new-lead-form";
import { AdminPage, Card, CardHeader, PageHeader } from "@/components/admin/ui/page";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Add lead",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminNewLeadPage() {
  await requireAdminPage();
  return (
    <AdminPage width="narrow">
      <PageHeader
        title="Add lead"
        description="For a lead from your own outreach: cold email, LinkedIn, Upwork, Fiverr or a referral. Website form submissions are added automatically."
        back={{ href: "/admin/leads", label: "Leads" }}
      />
      <Card>
        <CardHeader title="Lead details" description="An email that is already a lead is refused, so one person's history stays in one place." />
        <NewLeadForm />
      </Card>
    </AdminPage>
  );
}
