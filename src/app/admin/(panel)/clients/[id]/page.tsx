import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClientStatusBadge } from "@/components/admin/clients/client-status-badge";
import { ClientNoteForm } from "@/components/admin/client-note-form";
import { ClientWorkspaceForm } from "@/components/admin/client-workspace-form";
import { EditClientForm } from "@/components/admin/edit-client-form";
import { PaymentRow } from "@/components/admin/payment-row";
import { RecordPaymentForm } from "@/components/admin/record-payment-form";
import { Badge } from "@/components/admin/ui/badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { DetailLayout, MainSection } from "@/components/admin/ui/detail-layout";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { NoteIcon, PaymentsIcon } from "@/components/admin/ui/icons";
import { AdminPage, DetailItem, DetailList, PageHeader } from "@/components/admin/ui/page";
import { RailSection } from "@/components/admin/ui/rail-section";
import { nextBillingDateInDhaka } from "@/lib/agency-admin/billing";
import { CLIENT_PLAN_LABELS } from "@/lib/agency-admin/clients-labels";
import { findClientById } from "@/lib/agency-admin/clients-repository";
import { clientIdSchema } from "@/lib/agency-admin/clients-validation";
import { formatDhakaDateTime } from "@/lib/agency-admin/format-date";
import { formatCents } from "@/lib/agency-admin/money";
import { listPaymentsForClient } from "@/lib/agency-admin/payments-repository";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { formatLeadCount } from "@/lib/site-content/infrastructure";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Client detail",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminClientDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminClientDetailPage({ params }: AdminClientDetailPageProps) {
  await requireAdminPage();
  const { id } = await params;

  const idResult = clientIdSchema.safeParse(id);
  if (!idResult.success) notFound();

  const client = await findClientById(idResult.data);
  if (!client) notFound();

  const [payments, infrastructure] = await Promise.all([
    listPaymentsForClient(idResult.data),
    getSiteContent("infrastructure"),
  ]);
  const workspace = client.sendingWorkspace;
  const holdsWorkspace = workspace?.assigned === true && client.status !== "ENDED";
  const totalCollectedCents = payments.reduce((sum, payment) => sum + payment.amountCents, 0);
  const notes = [...client.notes].reverse();
  const nextBilling = client.status === "ACTIVE" ? nextBillingDateInDhaka(client.billingDayOfMonth) : null;

  const history = [
    { key: "started", at: client.startDate, text: `Client started on the ${CLIENT_PLAN_LABELS[client.plan]} plan` },
    ...payments.map((payment) => ({
      key: `payment-${payment.id}`,
      at: payment.paidAt,
      text: `Payment received: ${formatCents(payment.amountCents)}`,
    })),
    ...(client.endDate ? [{ key: "ended", at: client.endDate, text: "Client ended" }] : []),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const rail = (
    <>
      <RailSection title="Quick actions" defaultOpen>
        <div className="flex flex-col gap-2">
          <a href="#record-payment" className={adminButtonClass({ className: "w-full justify-start" })}>
            <PaymentsIcon className="size-4" />
            Record payment
          </a>
          <a href="#notes" className={adminButtonClass({ variant: "secondary", className: "w-full justify-start" })}>
            <NoteIcon className="size-4" />
            Add note
          </a>
        </div>
      </RailSection>

      <RailSection title="Plan and billing" summary={`${formatCents(client.monthlyAmountCents)} a month`}>
        <DetailList columns={1}>
          <DetailItem label="Status">
            <ClientStatusBadge status={client.status} />
          </DetailItem>
          <DetailItem label="Plan">{CLIENT_PLAN_LABELS[client.plan]}</DetailItem>
          <DetailItem label="Monthly amount">
            <span className="font-heading text-2xl text-ink">{formatCents(client.monthlyAmountCents)}</span>
          </DetailItem>
          {client.setupAmountCents ? (
            <DetailItem label="Setup amount">{`${formatCents(client.setupAmountCents)} one time`}</DetailItem>
          ) : null}
          <DetailItem label="Billing day">{`Day ${client.billingDayOfMonth} of each month`}</DetailItem>
          <DetailItem label="Next billing date">{nextBilling ?? "Only for active clients"}</DetailItem>
          <DetailItem label="Collected to date">
            <span>{formatCents(totalCollectedCents)}</span>{" "}
            <span className="text-ink-muted">{`from ${payments.length} payment${payments.length === 1 ? "" : "s"}`}</span>
          </DetailItem>
          <DetailItem label="Started">{utcInstantToDhakaDateOnly(client.startDate)}</DetailItem>
          {client.endDate ? <DetailItem label="Ended">{utcInstantToDhakaDateOnly(client.endDate)}</DetailItem> : null}
        </DetailList>
      </RailSection>

      <RailSection title="Contact" summary={`${client.name} · ${client.email}`}>
        <DetailList columns={1}>
          <DetailItem label="Name">{client.name}</DetailItem>
          <DetailItem label="Email">
            <a href={`mailto:${client.email}`} className="text-action hover:underline">
              {client.email}
            </a>
          </DetailItem>
          {client.website ? (
            <DetailItem label="Website">
              <a href={client.website} target="_blank" rel="noopener noreferrer" className="text-action hover:underline">
                {client.website}
              </a>
            </DetailItem>
          ) : null}
        </DetailList>
        <details className="group mt-4">
          <summary className={adminButtonClass({ variant: "secondary", size: "sm", className: "cursor-pointer list-none [&::-webkit-details-marker]:hidden" })}>
            <span className="group-open:hidden">Edit details</span>
            <span className="hidden group-open:inline">Close editor</span>
          </summary>
          <div className="mt-4">
            <EditClientForm client={client} />
          </div>
        </details>
      </RailSection>

      <RailSection
        title="Sending workspace"
        summary={holdsWorkspace ? workspace.name || "Assigned" : "None"}
      >
        <p className="mb-4 text-sm text-ink-muted">
          {holdsWorkspace
            ? `Uses 1 workspace and ${formatLeadCount(workspace.activeLeads)} active leads.`
            : workspace?.assigned
              ? "Ended clients don't count against capacity."
              : "No workspace assigned."}
        </p>
        <ClientWorkspaceForm
          clientId={client.id}
          workspace={workspace}
          defaultActiveLeads={infrastructure.workspaceActiveLeads}
        />
      </RailSection>
    </>
  );

  return (
    <AdminPage width="wide">
      <PageHeader
        title={client.company}
        back={{ href: "/admin/clients", label: "Clients" }}
        meta={
          <>
            <ClientStatusBadge status={client.status} />
            <Badge tone="muted">{CLIENT_PLAN_LABELS[client.plan]}</Badge>
            <span>Since {utcInstantToDhakaDateOnly(client.startDate)}</span>
            {client.sourceInquiryId ? (
              <Link href={`/admin/leads/${String(client.sourceInquiryId)}`} className="font-medium text-action hover:underline">
                View source lead
              </Link>
            ) : null}
          </>
        }
      />

      <DetailLayout rail={rail} railLabel="Client details">
        <MainSection title="Payments" id="payments" note="Newest first">
          {payments.length === 0 ? (
            <EmptyState compact icon={<PaymentsIcon />} title="No payments recorded yet." />
          ) : (
            <div className="-mt-3 divide-y divide-hairline border-b border-hairline">
              {payments.map((payment) => (
                <PaymentRow key={payment.id} payment={payment} showClient={false} flush />
              ))}
            </div>
          )}
          <div id="record-payment" className="mt-8 scroll-mt-24">
            <h3 className="font-sans text-[0.7rem] font-semibold tracking-[0.18em] text-ink uppercase">Record a payment</h3>
            <p className="mt-1 mb-4 text-sm text-ink-muted">Record money once it has actually arrived.</p>
            <RecordPaymentForm clientId={client.id} />
          </div>
        </MainSection>

        <MainSection title="Notes" id="notes" note="Private to the admin">
          <ClientNoteForm id={client.id} />
          {notes.length === 0 ? (
            <EmptyState compact icon={<NoteIcon className="size-6" />} title="No notes yet." />
          ) : (
            <ol className="mt-6 flex flex-col gap-5">
              {notes.map((note, index) => (
                <li key={index} className="border-l-2 border-hairline pl-3">
                  <p className="text-sm whitespace-pre-wrap text-ink">{note.text}</p>
                  <p className="mt-1 text-xs text-ink-muted">{formatDhakaDateTime(note.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
        </MainSection>

        <MainSection title="History" id="history" note="Newest first">
          <ol className="relative flex flex-col gap-4 before:absolute before:top-2 before:bottom-2 before:left-[0.3125rem] before:w-px before:bg-hairline">
            {history.map((event) => (
              <li key={event.key} className="relative flex flex-col gap-x-4 pl-7 sm:flex-row sm:items-baseline sm:justify-between">
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 left-0 size-[0.6875rem] rounded-full bg-ink-muted ring-4 ring-canvas"
                />
                <span className="text-sm text-ink">{event.text}</span>
                <span className="shrink-0 text-xs text-ink-muted">{utcInstantToDhakaDateOnly(event.at)}</span>
              </li>
            ))}
          </ol>
        </MainSection>
      </DetailLayout>
    </AdminPage>
  );
}
