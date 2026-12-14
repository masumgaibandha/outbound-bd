import type { ReactNode } from "react";

import { ButtonLink } from "@/components/public/button";
import { MAILBOX_ORDER_HREF } from "@/components/public/site-config";
import { CheckIcon } from "@/components/public/icons";
import { Section, type SectionTone } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { WorkspaceWaitlistForm } from "@/components/public/workspace-waitlist-form";
import { formatPriceCents } from "@/lib/pricing-catalog";
import {
  formatLeadCount,
  infrastructureExampleLine,
  type InfrastructureContent,
} from "@/lib/site-content/infrastructure";

/** The one service page that shows this section, besides /pricing. */
export const INFRASTRUCTURE_SERVICE_SLUG = "cold-email-outreach";

/** Where "Ask about infrastructure" goes: the contact form, prefilled with the infrastructure service. */
export const INFRASTRUCTURE_CONTACT_HREF = "/contact?service=email-infrastructure";

function Bullets({ items, onDark = false }: { items: string[]; onDark?: boolean }) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((item) => (
        <li key={item} className={`flex items-start gap-2.5 text-sm ${onDark ? "text-on-dark" : "text-ink"}`}>
          <CheckIcon
            width={16}
            height={16}
            aria-hidden="true"
            className={`mt-0.5 shrink-0 ${onDark ? "text-action-dark" : "text-action"}`}
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

function Price({ amount, unit, onDark = false }: { amount: string; unit: string; onDark?: boolean }) {
  return (
    <p className="mt-5 flex items-baseline gap-2">
      <span className={`font-heading stat-num text-4xl font-bold tracking-tight ${onDark ? "text-on-dark" : "text-ink"}`}>
        {amount}
      </span>
      <span className={`text-sm ${onDark ? "text-on-dark-muted" : "text-ink-muted"}`}>{unit}</span>
    </p>
  );
}

function Eyebrow({ children, onDark = false }: { children: ReactNode; onDark?: boolean }) {
  return (
    <p
      className={`text-xs font-semibold tracking-[0.16em] uppercase ${onDark ? "text-on-dark-muted" : "text-ink-muted"}`}
    >
      {children}
    </p>
  );
}

/**
 * The "Cold email infrastructure" section on /pricing and the cold email
 * outreach service page: inboxes, domains and the sending workspace
 * add-on, priced from the `infrastructure` content block. The workspace
 * card is the highlighted one (dark Ink), since it is the add-on.
 *
 * When `workspaceAvailable` is false (workspaces or the lead pool are
 * full, or the add-on is paused; see `get-public-infrastructure.ts`) the
 * workspace card says "Currently full, join the waitlist" and shows the
 * waitlist form. Inboxes and domains are always offered.
 */
export function InfrastructurePricingSection({
  infrastructure,
  workspaceAvailable,
  tone = "canvas",
}: {
  infrastructure: InfrastructureContent;
  workspaceAvailable: boolean;
  tone?: SectionTone;
}) {
  return (
    <Section tone={tone} labelledBy="infrastructure-heading" id="infrastructure">
      <div id="infrastructure-heading">
        <SectionHeading
          eyebrow="Cold email infrastructure"
          title="Inboxes, domains and a sending workspace"
          description="Add the sending setup your campaign needs to any Outbound BD service. Priced separately, so you only pay for what you use."
        />
      </div>

      <ul className="mt-14 grid gap-5 lg:grid-cols-3" data-testid="infrastructure-pricing">
        <li className="card-static border-hairline bg-surface flex flex-col rounded-2xl border p-7" data-reveal>
          <Eyebrow>Inboxes</Eyebrow>
          <h3 className="font-heading text-ink mt-3 text-xl font-bold tracking-tight">Google or Microsoft inboxes</h3>
          <Price amount={formatPriceCents(infrastructure.inboxPriceCents)} unit="per inbox / month" />
          <Bullets
            items={[
              "Google Workspace or Microsoft 365",
              `Minimum ${infrastructure.inboxMinimum} inboxes`,
              "Set up for you",
            ]}
          />
        </li>

        <li className="card-static border-hairline bg-surface flex flex-col rounded-2xl border p-7" data-reveal>
          <Eyebrow>Domains</Eyebrow>
          <h3 className="font-heading text-ink mt-3 text-xl font-bold tracking-tight">Sending domains</h3>
          <Price amount={formatPriceCents(infrastructure.domainPricePerYearCents)} unit="per domain / year" />
          <Bullets items={["Registered for you", "Or bring your own domains"]} />
        </li>

        <li
          className="bg-ink text-on-dark dot-grid relative flex flex-col rounded-2xl p-7 shadow-[0_24px_48px_-24px_rgb(26_24_21/0.55)]"
          data-reveal
          data-testid="workspace-addon"
        >
          <div className="flex items-center justify-between gap-3">
            <Eyebrow onDark>Sending workspace</Eyebrow>
            <span className="bg-action-dark text-ink rounded-full px-3 py-1 text-xs font-semibold">
              {workspaceAvailable ? "Add-on" : "Currently full"}
            </span>
          </div>
          <h3 className="font-heading text-on-dark mt-3 text-xl font-bold tracking-tight">ReachInbox workspace</h3>
          <Price amount={formatPriceCents(infrastructure.workspacePriceCents)} unit="per month" onDark />
          <Bullets
            onDark
            items={[
              `Up to ${formatLeadCount(infrastructure.workspaceActiveLeads)} active leads`,
              "Unlimited inboxes and warm-up",
              "Setup and support included",
            ]}
          />
          <p className="text-on-dark-muted mt-6 text-xs leading-relaxed">
            Available only as an add-on with any Outbound BD service.
          </p>
          {workspaceAvailable ? null : (
            <div className="border-on-dark/15 mt-6 border-t pt-6" data-testid="workspace-waitlist">
              <p className="text-on-dark font-semibold">Currently full, join the waitlist</p>
              <p className="text-on-dark-muted mt-1 text-sm leading-relaxed">
                Every workspace is taken right now. Leave your details and we&apos;ll email you when one opens.
              </p>
              <WorkspaceWaitlistForm />
            </div>
          )}
        </li>
      </ul>

      <div
        className="border-hairline bg-surface mt-8 flex flex-col gap-5 rounded-2xl border p-6 md:flex-row md:items-center md:justify-between md:p-7"
        data-reveal
      >
        <p className="text-ink text-sm">
          <span className="text-ink-muted mr-2 text-xs font-semibold tracking-[0.16em] uppercase">Example</span>
          <span className="font-semibold" data-testid="infrastructure-example-line">
            {infrastructureExampleLine(infrastructure)}
          </span>
        </p>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <ButtonLink href={MAILBOX_ORDER_HREF} tone="action">
            Order inboxes
          </ButtonLink>
          <ButtonLink href={INFRASTRUCTURE_CONTACT_HREF} tone="outline">
            Ask about infrastructure
          </ButtonLink>
        </div>
      </div>
    </Section>
  );
}
