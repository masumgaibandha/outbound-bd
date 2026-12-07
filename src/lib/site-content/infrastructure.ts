import { z } from "zod";

import { formatPriceCents } from "@/lib/pricing-catalog";

/**
 * The `infrastructure` content block: cold email infrastructure pricing
 * (inboxes, domains, the ReachInbox sending workspace add-on), shown as the
 * "Cold email infrastructure" section on /pricing and the cold email
 * outreach service page. Staff edit it from `/admin/content/infrastructure`.
 *
 * Editable: the prices (integer cents), the inbox minimum and the active
 * leads one workspace includes. The section's wording and the example's
 * inbox count stay in code. Client-safe (no server imports).
 */

export const MAX_INFRA_PRICE_CENTS = 1_000_000; // $10,000
export const MAX_INBOX_MINIMUM = 1_000;
export const MAX_ACTIVE_LEADS = 10_000_000;

/** The example under the section: this many inboxes plus one workspace. */
export const EXAMPLE_INBOX_COUNT = 10;

const centsSchema = z
  .number("Enter an amount")
  .int("Use whole cents")
  .min(0, "Amount can't be negative")
  .max(MAX_INFRA_PRICE_CENTS, "Amount is too large");

const wholeNumber = (min: number, max: number) =>
  z
    .number("Enter a whole number")
    .int("Enter a whole number")
    .min(min, `Enter ${min.toLocaleString("en-US")} or more`)
    .max(max, `Keep it under ${max.toLocaleString("en-US")}`);

export const infrastructureContentSchema = z.strictObject({
  /** Per Google or Microsoft inbox, per month. */
  inboxPriceCents: centsSchema,
  /** The fewest inboxes a client can order. */
  inboxMinimum: wholeNumber(1, MAX_INBOX_MINIMUM),
  /** Per domain, per year. */
  domainPricePerYearCents: centsSchema,
  /** The sending workspace add-on, per month. */
  workspacePriceCents: centsSchema,
  /** Active leads one workspace includes. */
  workspaceActiveLeads: wholeNumber(1, MAX_ACTIVE_LEADS),
});

export type InfrastructureContent = z.output<typeof infrastructureContentSchema>;

export const INFRASTRUCTURE_DEFAULT: InfrastructureContent = {
  inboxPriceCents: 250,
  inboxMinimum: 5,
  domainPricePerYearCents: 1400,
  workspacePriceCents: 2900,
  workspaceActiveLeads: 5000,
};

/** "$54": `EXAMPLE_INBOX_COUNT` inboxes plus one workspace, per month. Integer cents throughout. */
export function exampleMonthlyCents(content: InfrastructureContent): number {
  return EXAMPLE_INBOX_COUNT * content.inboxPriceCents + content.workspacePriceCents;
}

/** "10 inboxes + workspace = $54/month, plus domains". */
export function infrastructureExampleLine(content: InfrastructureContent): string {
  return `${EXAMPLE_INBOX_COUNT} inboxes + workspace = ${formatPriceCents(exampleMonthlyCents(content))}/month, plus domains`;
}

export function formatLeadCount(count: number): string {
  return count.toLocaleString("en-US");
}
