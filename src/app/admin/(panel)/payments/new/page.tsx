import type { Metadata } from "next";
import Link from "next/link";

import { RecordPaymentForm } from "@/components/admin/record-payment-form";
import { adminButtonClass } from "@/components/admin/ui/button";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { Field, selectClass } from "@/components/admin/ui/form";
import { ClientsIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, CardBody, CardHeader, PageHeader } from "@/components/admin/ui/page";
import { findClientById, listClientOptions } from "@/lib/agency-admin/clients-repository";
import { clientIdSchema, type RawSearchParams } from "@/lib/agency-admin/clients-validation";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "New payment",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * "+ New > New payment": pick the client, then record a payment with the
 * same form the client's own page uses (`createPaymentAction`). Picking is
 * a GET form, so the chosen client is in the URL (`?client=<id>`).
 */
export default async function NewPaymentPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdminPage();
  const params = await searchParams;
  const rawClient = Array.isArray(params.client) ? params.client[0] : params.client;
  const clientId = clientIdSchema.safeParse(rawClient ?? "").success ? (rawClient as string) : null;

  const [options, client] = await Promise.all([listClientOptions(), clientId ? findClientById(clientId) : null]);

  return (
    <AdminPage width="narrow">
      <PageHeader
        title="New payment"
        description="Record money you have received. Amounts are USD."
        back={{ href: "/admin/payments", label: "Payments" }}
      />

      {options.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClientsIcon className="size-6" />}
            title="Add a client before recording a payment."
            action={
              <Link href="/admin/clients/new" className={adminButtonClass({ size: "sm" })}>
                Add client
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader title="Client" />
            <CardBody>
              <form method="GET" className="flex flex-wrap items-end gap-3">
                <Field label="Paid by" htmlFor="new-payment-client" className="min-w-0 flex-1">
                  <select
                    id="new-payment-client"
                    name="client"
                    defaultValue={client?.id ?? ""}
                    required
                    className={selectClass}
                  >
                    <option value="" disabled>
                      Choose a client
                    </option>
                    {options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.company}
                      </option>
                    ))}
                  </select>
                </Field>
                <button type="submit" className={adminButtonClass({ variant: "secondary" })}>
                  {client ? "Change" : "Continue"}
                </button>
              </form>
            </CardBody>
          </Card>

          {client ? (
            <Card>
              <CardHeader
                title={`Payment from ${client.company}`}
                actions={
                  <Link href={`/admin/clients/${client.id}`} className="text-xs text-ink-muted underline-offset-4 hover:text-ink hover:underline">
                    Open client
                  </Link>
                }
              />
              <CardBody>
                <RecordPaymentForm clientId={client.id} />
              </CardBody>
            </Card>
          ) : clientId ? (
            <p role="alert" className="text-sm text-error">
              That client could not be found. Choose another.
            </p>
          ) : null}
        </div>
      )}
    </AdminPage>
  );
}
