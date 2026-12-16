import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ClientLinkOrCreateForm } from "@/components/admin/client-link-or-create-form";
import { DeleteLeadButton } from "@/components/admin/leads/delete-lead-button";
import { LeadDetailsEditor } from "@/components/admin/leads/lead-details-editor";
import { LeadFollowUpForm } from "@/components/admin/leads/lead-follow-up-form";
import { LeadQuickActions } from "@/components/admin/leads/lead-quick-actions";
import { LeadStageStepper } from "@/components/admin/leads/lead-stage-stepper";
import { FollowUpDate } from "@/components/admin/leads/stage-badge";
import { LeadNoteForm } from "@/components/admin/lead-note-form";
import { LeadTimeline } from "@/components/admin/lead-timeline";
import { Badge } from "@/components/admin/ui/badge";
import { DetailLayout, MainSection } from "@/components/admin/ui/detail-layout";
import { AdminPage, DetailItem, DetailList, PageHeader } from "@/components/admin/ui/page";
import { RailSection } from "@/components/admin/ui/rail-section";
import { findClientBySourceInquiryId } from "@/lib/agency-admin/clients-repository";
import { formatDhakaDateTime, formatDhakaShortDate } from "@/lib/agency-admin/format-date";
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

  const noteFieldId = `note-${lead.id}`;
  const followUpFieldId = `follow-up-${lead.id}`;
  const tags = lead.tags ?? [];
  const closed = isClosedStatus(lead.status);

  const rail = (
    <>
      <RailSection title="Quick actions" defaultOpen>
        <LeadQuickActions
          noteFieldId={noteFieldId}
          followUpFieldId={followUpFieldId}
          clientId={existingClient?.id ?? null}
          won={lead.status === "WON"}
        />
      </RailSection>

      <RailSection title="Contact" summary={`${lead.company ?? lead.name} · ${lead.email}`}>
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
        <div className="mt-4">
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
        </div>
      </RailSection>

      <RailSection
        title="Follow-up"
        id="follow-up"
        summary={lead.nextFollowUpAt ? formatDhakaShortDate(lead.nextFollowUpAt) : "None planned"}
      >
        <div className="mb-3 flex items-center justify-between gap-2 text-sm">
          <span className="text-ink-muted">Next follow-up</span>
          {lead.nextFollowUpAt ? (
            <FollowUpDate at={lead.nextFollowUpAt} closed={closed} className="text-sm" />
          ) : (
            <span className="text-ink-muted">None planned</span>
          )}
        </div>
        <LeadFollowUpForm
          id={lead.id}
          current={lead.nextFollowUpAt ? utcInstantToDhakaDateOnly(new Date(lead.nextFollowUpAt)) : ""}
        />
      </RailSection>

      <RailSection title="Source and channel" summary={CHANNEL_LABELS[channel] ?? channel}>
        <DetailList columns={1}>
          <DetailItem label="Channel">{CHANNEL_LABELS[channel] ?? channel}</DetailItem>
          <DetailItem label="Source">{SOURCE_LABELS[lead.source] ?? lead.source}</DetailItem>
          {lead.domain && !lead.tool ? <DetailItem label="Domain">{lead.domain}</DetailItem> : null}
          {lead.tool ? <DetailItem label="Free tool">{toolLabel(lead.tool)}</DetailItem> : null}
          {lead.tool && lead.domain ? <DetailItem label="Domain checked">{lead.domain}</DetailItem> : null}
          {lead.toolResultId ? (
            <DetailItem label="Latest result id">
              <code className="text-xs break-all">{lead.toolResultId}</code>
            </DetailItem>
          ) : null}
          {lead.tool || lead.toolResultId || lead.marketingConsent !== undefined ? (
            <DetailItem label="Marketing emails">
              {lead.marketingConsent
                ? `Agreed${lead.marketingConsentAt ? ` on ${formatDhakaDateTime(lead.marketingConsentAt)}` : ""}`
                : "Not agreed"}
            </DetailItem>
          ) : null}
          {attribution.map((item) => (
            <DetailItem key={item.label} label={item.label}>
              {item.value}
            </DetailItem>
          ))}
        </DetailList>
      </RailSection>

      <RailSection title="Tags" summary={tags.length > 0 ? tags.map(tagLabel).join(", ") : "None"}>
        {tags.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag}>
                <Badge tone="accent">{tagLabel(tag)}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">No tags. Forms and imports add them.</p>
        )}
      </RailSection>

      <RailSection title="Client" id="client" defaultOpen={lead.status === "WON" && !existingClient}>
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
      </RailSection>
    </>
  );

  return (
    <AdminPage width="wide">
      <PageHeader
        title={lead.name}
        back={{ href: "/admin/leads", label: "Leads" }}
        moreActions={<DeleteLeadButton id={lead.id} clientId={existingClient?.id ?? null} />}
        meta={
          <>
            <Badge tone="muted">{CHANNEL_LABELS[channel] ?? channel}</Badge>
            <span>
              Added {formatDhakaDateTime(lead.createdAt)} · {SOURCE_LABELS[lead.source] ?? lead.source}
            </span>
          </>
        }
      />

      <LeadStageStepper id={lead.id} currentStatus={lead.status} />

      <DetailLayout rail={rail} railLabel="Lead details">
        {inquiryDetails.length > 0 ? (
          <MainSection title="What they told us" id="told-us" note="From the form they sent">
            <DetailList>
              {inquiryDetails.map((item) => (
                <DetailItem key={item.label} label={item.label}>
                  {item.value}
                </DetailItem>
              ))}
            </DetailList>
          </MainSection>
        ) : null}

        <MainSection title="Activity" id="activity" note="Newest first">
          <div className="flex flex-col gap-8">
            <LeadNoteForm id={lead.id} />
            <LeadTimeline activities={activities} createdAt={lead.createdAt} source={lead.source} channel={channel} />
          </div>
        </MainSection>
      </DetailLayout>
    </AdminPage>
  );
}
