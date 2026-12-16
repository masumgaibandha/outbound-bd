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
import { EmptyState } from "@/components/admin/ui/empty-state";
import { PaymentsIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, CardBody, CardHeader, DetailItem, DetailList, PageHeader } from "@/components/admin/ui/page";
import { StatCard } from "@/components/admin/ui/stat-card";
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

  return (
    <AdminPage>
      <PageHeader
        title={client.company}
        back={{ href: "/admin/clients", label: "Clients" }}
        meta={
          <>
            <ClientStatusBadge status={client.status} />
            <Badge tone="muted">{CLIENT_PLAN_LABELS[client.plan]}</Badge>
            <span>
              {client.name} · started {utcInstantToDhakaDateOnly(client.startDate)}
            </span>
            {client.sourceInquiryId ? (
              <Link href={`/admin/leads/${String(client.sourceInquiryId)}`} className="font-medium text-action hover:underline">
                View source lead
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3 lg:gap-4">
        <StatCard label="Monthly amount" value={formatCents(client.monthlyAmountCents)} hint="What they've agreed to pay" />
        <StatCard
          label="Collected to date"
          value={formatCents(totalCollectedCents)}
          hint={`${payments.length} payment${payments.length === 1 ? "" : "s"} recorded`}
        />
        <StatCard
          label="Next billing date"
          value={nextBilling ?? "N/A"}
          hint={nextBilling ? `Day ${client.billingDayOfMonth} of each month` : "Only for active clients"}
        />
      </div>

      <div className="mt-4 grid items-start gap-4 lg:mt-6 lg:grid-cols-3 lg:gap-6">
        <div className="flex flex-col gap-4 lg:col-span-2 lg:gap-6">
          <Card id="payments" className="scroll-mt-20">
            <CardHeader title="Payments" description="Record money once it has actually arrived." />
            <CardBody className="border-b border-hairline">
              <RecordPaymentForm clientId={client.id} />
            </CardBody>
            {payments.length === 0 ? (
              <EmptyState compact icon={<PaymentsIcon />} title="No payments recorded yet." />
            ) : (
              <div className="divide-y divide-hairline">
                {payments.map((payment) => (
                  <PaymentRow key={payment.id} payment={payment} showClient={false} />
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Details" description="Contact, plan and billing terms." />
            <CardBody>
              <EditClientForm client={client} />
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:gap-6">
          <Card>
            <CardHeader title="Contact" />
            <CardBody>
              <DetailList columns={1}>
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
                {client.endDate ? <DetailItem label="End date">{utcInstantToDhakaDateOnly(client.endDate)}</DetailItem> : null}
              </DetailList>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Sending workspace"
              description={
                holdsWorkspace
                  ? `Uses 1 workspace and ${formatLeadCount(workspace.activeLeads)} active leads.`
                  : workspace?.assigned
                    ? "Ended clients don't count against capacity."
                    : "No workspace assigned."
              }
            />
            <CardBody>
              <ClientWorkspaceForm
                clientId={client.id}
                workspace={workspace}
                defaultActiveLeads={infrastructure.workspaceActiveLeads}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Private notes" />
            <CardBody className="flex flex-col gap-4">
              <ClientNoteForm id={client.id} />
              {notes.length === 0 ? (
                <p className="text-sm text-ink-muted">No notes yet.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {notes.map((note, index) => (
                    <li key={index} className="rounded-lg bg-canvas px-3.5 py-2.5">
                      <p className="text-sm whitespace-pre-wrap text-ink">{note.text}</p>
                      <p className="mt-1 text-xs text-ink-muted">{formatDhakaDateTime(note.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </AdminPage>
  );
}
