import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ClientLinkOrCreateForm } from "@/components/admin/client-link-or-create-form";
import { LeadDetailsEditor } from "@/components/admin/leads/lead-details-editor";
import { LeadFollowUpForm } from "@/components/admin/leads/lead-follow-up-form";
import { FollowUpDate, StageBadge } from "@/components/admin/leads/stage-badge";
import { LeadNoteForm } from "@/components/admin/lead-note-form";
import { LeadStatusForm } from "@/components/admin/lead-status-form";
import { LeadTimeline } from "@/components/admin/lead-timeline";
import { Badge } from "@/components/admin/ui/badge";
import { AdminPage, Card, CardBody, CardHeader, DetailItem, DetailList, PageHeader } from "@/components/admin/ui/page";
import { findClientBySourceInquiryId } from "@/lib/agency-admin/clients-repository";
import { formatDhakaDateTime } from "@/lib/agency-admin/format-date";
import {
  CHANNEL_LABELS,
  tagLabel,
  toolLabel,
  SOURCE_LABELS,
  activeClientsLabel,
  budgetLabel,
  isClosedStatus,
  needLabel,
  outreachVolumeLabel,
  serviceLabel,
  teamSizeLabel,
} from "@/lib/agency-admin/labels";
import { listLeadActivity } from "@/lib/agency-admin/lead-activity-repository";
import { findLeadById } from "@/lib/agency-admin/leads-repository";
import { suggestedMonthlyCentsByPlan } from "@/lib/agency-admin/suggested-monthly-price";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { leadIdSchema } from "@/lib/agency-admin/validation";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { resolvePricing } from "@/lib/site-content/pricing";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Lead detail",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminLeadDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminLeadDetailPage({ params }: AdminLeadDetailPageProps) {
  await requireAdminPage();
  const { id } = await params;

  const idResult = leadIdSchema.safeParse(id);
  if (!idResult.success) notFound();

  const lead = await findLeadById(idResult.data);
  if (!lead) notFound();

  const [existingClient, activities, pricing] = await Promise.all([
    findClientBySourceInquiryId(idResult.data),
    listLeadActivity(lead.id),
    getSiteContent("pricing"),
  ]);
  const { managedPlans } = resolvePricing(pricing);
  const channel = lead.channel ?? "website-form";

  const inquiryDetails = [
    lead.budgetRange ? { label: "Budget", value: budgetLabel(lead.budgetRange) } : null,
    lead.service ? { label: "Service", value: serviceLabel(lead.service) } : null,
    lead.need ? { label: "Need", value: needLabel(lead.source, lead.need) } : null,
    lead.targetMarket ? { label: "Target market", value: lead.targetMarket } : null,
    lead.monthlyOutreachVolume
      ? { label: "Monthly outreach volume", value: outreachVolumeLabel(lead.monthlyOutreachVolume) }
      : null,
    lead.currentOutreachSetup ? { label: "Current outreach setup", value: lead.currentOutreachSetup } : null,
    lead.goals ? { label: "Goals", value: lead.goals } : null,
    lead.activeClients ? { label: "Active clients", value: activeClientsLabel(lead.activeClients) } : null,
    lead.teamSize ? { label: "Team size", value: teamSizeLabel(lead.teamSize) } : null,
  ].filter((item): item is { label: string; value: string } => item !== null);

  const attribution = lead.attribution
    ? [
        { label: "Landing path", value: lead.attribution.landingPath },
        { label: "UTM source", value: lead.attribution.utmSource },
        { label: "UTM medium", value: lead.attribution.utmMedium },
        { label: "UTM campaign", value: lead.attribution.utmCampaign },
        { label: "UTM content", value: lead.attribution.utmContent },
        { label: "UTM term", value: lead.attribution.utmTerm },
        { label: "Facebook click id", value: lead.attribution.fbclid },
      ].filter((item): item is { label: string; value: string } => Boolean(item.value))
    : [];

  return (
    <AdminPage>
      <PageHeader
        title={lead.name}
        back={{ href: "/admin/leads", label: "Leads" }}
        meta={
          <>
            <StageBadge status={lead.status} />
            <Badge tone="muted">{CHANNEL_LABELS[channel] ?? channel}</Badge>
            {(lead.tags ?? []).map((tag) => (
              <Badge key={tag} tone="accent">
                {tagLabel(tag)}
              </Badge>
            ))}
            <span>
              {formatDhakaDateTime(lead.createdAt)} · {SOURCE_LABELS[lead.source] ?? lead.source}
            </span>
          </>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-3 lg:gap-6">
        <div className="flex flex-col gap-4 lg:order-2 lg:gap-6">
          <Card>
            <CardHeader title="Stage and follow-up" />
            <CardBody className="flex flex-col gap-5">
              <div>
                <p className="mb-2 text-xs font-medium text-ink-muted">Stage</p>
                <LeadStatusForm id={lead.id} currentStatus={lead.status} />
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-ink-muted">Next follow-up</p>
                  {lead.nextFollowUpAt ? <FollowUpDate at={lead.nextFollowUpAt} closed={isClosedStatus(lead.status)} /> : null}
                </div>
                <LeadFollowUpForm
                  id={lead.id}
                  current={lead.nextFollowUpAt ? utcInstantToDhakaDateOnly(new Date(lead.nextFollowUpAt)) : ""}
                />
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Contact" />
            <CardBody className="flex flex-col gap-5">
              <DetailList columns={1}>
                <DetailItem label="Email">
                  <a href={`mailto:${lead.email}`} className="text-action hover:underline">
                    {lead.email}
                  </a>
                </DetailItem>
                {lead.company ? <DetailItem label="Company">{lead.company}</DetailItem> : null}
                {lead.website ? (
                  <DetailItem label="Website">
                    <a href={lead.website} target="_blank" rel="noopener noreferrer" className="text-action hover:underline">
                      {lead.website}
                    </a>
                  </DetailItem>
                ) : null}
              </DetailList>
              <LeadDetailsEditor
                id={lead.id}
                values={{
                  name: lead.name,
                  email: lead.email,
                  company: lead.company,
                  website: lead.website,
                  channel,
                }}
              />
            </CardBody>
          </Card>

          <Card id="client">
            <CardHeader title="Client" />
            <CardBody>
              <ClientLinkOrCreateForm
                leadId={lead.id}
                leadStatus={lead.status}
                existingClientId={existingClient?.id ?? null}
                defaultName={lead.name}
                defaultCompany={lead.company ?? ""}
                defaultEmail={lead.email}
                defaultWebsite={lead.website ?? ""}
                suggestedMonthlyCents={suggestedMonthlyCentsByPlan(managedPlans)}
              />
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:order-1 lg:col-span-2 lg:gap-6">
          <Card>
            <CardHeader title="Activity" description="Notes, stage changes and follow-ups, newest first." />
            <CardBody className="flex flex-col gap-6">
              <LeadNoteForm id={lead.id} />
              <LeadTimeline activities={activities} createdAt={lead.createdAt} source={lead.source} channel={channel} />
            </CardBody>
          </Card>

          {inquiryDetails.length > 0 ? (
            <Card>
              <CardHeader title="What they told us" description="From the form they submitted." />
              <CardBody>
                <DetailList>
                  {inquiryDetails.map((item) => (
                    <DetailItem key={item.label} label={item.label}>
                      {item.value}
                    </DetailItem>
                  ))}
                </DetailList>
              </CardBody>
            </Card>
          ) : null}

          {lead.tool || lead.toolResultId || lead.marketingConsent !== undefined ? (
            <Card>
              <CardHeader title="Free tool" description="From a free tool report request." />
              <CardBody>
                <DetailList>
                  {lead.tool ? <DetailItem label="Tool">{toolLabel(lead.tool)}</DetailItem> : null}
                  {lead.domain ? <DetailItem label="Domain checked">{lead.domain}</DetailItem> : null}
                  {lead.toolResultId ? (
                    <DetailItem label="Latest result id">
                      <code className="text-xs break-all">{lead.toolResultId}</code>
                    </DetailItem>
                  ) : null}
                  <DetailItem label="Marketing emails">
                    {lead.marketingConsent
                      ? `Agreed${lead.marketingConsentAt ? ` on ${formatDhakaDateTime(lead.marketingConsentAt)}` : ""}`
                      : "Not agreed"}
                  </DetailItem>
                </DetailList>
              </CardBody>
            </Card>
          ) : null}

          {attribution.length > 0 ? (
            <Card>
              <CardHeader title="Attribution" description="First-touch campaign data captured on the landing page." />
              <CardBody>
                <DetailList>
                  {attribution.map((item) => (
                    <DetailItem key={item.label} label={item.label}>
                      {item.value}
                    </DetailItem>
                  ))}
                </DetailList>
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </AdminPage>
  );
}
