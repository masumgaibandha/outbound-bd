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
 * inbox count stay in code.
 *
 * The same block holds the workspace capacity settings (admin only, never
 * shown on the site): how many ReachInbox workspaces exist, how many are
 * kept for Outbound BD itself, the shared active lead pool, and a manual
 * "pause add-on" switch. See `src/lib/infrastructure/capacity.ts` for how
 * they decide whether the public add-on is open or shows the waitlist.
 * They have defaults, so a block saved before they existed still reads.
 *
 * It also holds the mailbox order settings for /cold-email-inboxes: the
 * one-time setup fee per order and how many inboxes go on one domain
 * (see `src/lib/mailbox-order/pricing.ts`). Same rule: they have
 * defaults, so the saved document needs no migration.
 * Client-safe (no server imports).
 */

export const MAX_INFRA_PRICE_CENTS = 1_000_000; // $10,000
export const MAX_INBOX_MINIMUM = 1_000;
export const MAX_ACTIVE_LEADS = 10_000_000;
export const MAX_WORKSPACES = 1_000;
export const MAX_INBOXES_PER_DOMAIN = 100;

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

/** Checkbox values ("on") and the strings "true"/"false" become booleans. */
const booleanSchema = z.preprocess((value) => {
  if (value === "on" || value === "true") return true;
  if (value === "false" || value === "off" || value === "") return false;
  return value;
}, z.boolean("Choose yes or no"));

export const infrastructureContentSchema = z
  .strictObject({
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
    /** Capacity: every ReachInbox workspace Outbound BD has. */
    totalWorkspaces: wholeNumber(0, MAX_WORKSPACES).default(20),
    /** Capacity: workspaces kept for Outbound BD's own campaigns, never offered to clients. */
    reservedWorkspaces: wholeNumber(0, MAX_WORKSPACES).default(2),
    /** Capacity: active leads shared by every client workspace. */
    activeLeadPool: wholeNumber(0, MAX_ACTIVE_LEADS * 10).default(100_000),
    /** Capacity: on = the public add-on shows the waitlist whatever the counts say. */
    addonPaused: booleanSchema.default(false),
    /** Mailbox orders (/cold-email-inboxes): one-time setup fee per order. */
    setupFeeCents: centsSchema.default(2000),
    /** Mailbox orders: the fewest inboxes we put on one domain. */
    inboxesPerDomainMin: wholeNumber(1, MAX_INBOXES_PER_DOMAIN).default(3),
    /** Mailbox orders: the most inboxes we put on one domain. */
    inboxesPerDomainMax: wholeNumber(1, MAX_INBOXES_PER_DOMAIN).default(5),
  })
  .refine((content) => content.reservedWorkspaces <= content.totalWorkspaces, {
    message: "Can't reserve more workspaces than there are",
    path: ["reservedWorkspaces"],
  })
  .refine((content) => content.inboxesPerDomainMin <= content.inboxesPerDomainMax, {
    message: "Can't be more than the most inboxes per domain",
    path: ["inboxesPerDomainMin"],
  });

export type InfrastructureContent = z.output<typeof infrastructureContentSchema>;

export const INFRASTRUCTURE_DEFAULT: InfrastructureContent = {
  inboxPriceCents: 250,
  inboxMinimum: 5,
  domainPricePerYearCents: 1400,
  workspacePriceCents: 2900,
  workspaceActiveLeads: 5000,
  totalWorkspaces: 20,
  reservedWorkspaces: 2,
  activeLeadPool: 100_000,
  addonPaused: false,
  setupFeeCents: 2000,
  inboxesPerDomainMin: 3,
  inboxesPerDomainMax: 5,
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
