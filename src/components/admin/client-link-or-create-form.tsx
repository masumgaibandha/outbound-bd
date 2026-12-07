import Link from "next/link";

import { CreateClientForm } from "@/components/admin/create-client-form";
import type { SuggestedMonthlyCents } from "@/lib/agency-admin/suggested-monthly-price";
import type { InquiryStatus } from "@/lib/models/inquiry";

/**
 * The lead detail page's "Create client" / "View client" branch — a Server
 * Component (no client-side state of its own) that decides which of three
 * states to render, computed by the page from a single
 * `findClientBySourceInquiryId()` lookup: a link to the existing client, the
 * prefilled create form (only once the lead is WON), or a neutral message
 * otherwise. "Never create a client automatically, never a duplicate" is
 * enforced by construction here — the form only ever renders when
 * `existingClientId` is `null`.
 */
export function ClientLinkOrCreateForm({
  leadId,
  leadStatus,
  existingClientId,
  defaultName,
  defaultCompany,
  defaultEmail,
  defaultWebsite,
  suggestedMonthlyCents,
}: {
  leadId: string;
  leadStatus: InquiryStatus;
  existingClientId: string | null;
  defaultName: string;
  defaultCompany: string;
  defaultEmail: string;
  defaultWebsite: string;
  suggestedMonthlyCents: SuggestedMonthlyCents;
}) {
  if (existingClientId) {
    return (
      <p className="text-sm text-ink-muted">
        This lead is linked to a client.{" "}
        <Link
          href={`/admin/clients/${existingClientId}`}
          className="font-medium text-action hover:underline"
        >
          View client &rarr;
        </Link>
      </p>
    );
  }

  if (leadStatus !== "WON") {
    return (
      <p className="text-sm text-ink-muted">
        Available once this lead is marked Won.
      </p>
    );
  }

  return (
    <div>
      <CreateClientForm
        sourceInquiryId={leadId}
        suggestedMonthlyCents={suggestedMonthlyCents}
        defaultName={defaultName}
        defaultCompany={defaultCompany}
        defaultEmail={defaultEmail}
        defaultWebsite={defaultWebsite}
      />
    </div>
  );
}
