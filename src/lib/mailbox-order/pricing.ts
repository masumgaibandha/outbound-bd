import type { InfrastructureContent } from "@/lib/site-content/infrastructure";

/**
 * Mailbox order rules and totals for /cold-email-inboxes. Pure and
 * client-safe: the order form runs it as the visitor types (with the
 * prices the page was built with), and `/api/mailbox-order` runs it again
 * with the prices read from the database, which are the ones saved and
 * invoiced. Every amount is an integer number of cents.
 *
 * - Inboxes: Google + Microsoft together must reach `inboxMinimum`. Either
 *   can be 0. Each is capped at `MAX_INBOXES_PER_PROVIDER`.
 * - Domains: one choice per order, our domains ("buy") or theirs ("own").
 *   We put `inboxesPerDomainMin` to `inboxesPerDomainMax` inboxes on a
 *   domain, so an order needs at least ceil(total / max) domains and buys
 *   at most floor(total / min), never fewer than that minimum, never fewer
 *   than 1. With 3 and 5: 5 inboxes = 1 domain, 7 = 2, 10 = 2 to 3,
 *   12 = 3 to 4. The suggested count uses the middle of the ratio,
 *   ceil(total / 4) with the defaults, clamped into the range. Own domains
 *   only have the minimum.
 * - Totals: monthly = inboxes x inbox price. First invoice = first month +
 *   one year of bought domains + the one-time setup fee.
 */

export const MAX_INBOXES_PER_PROVIDER = 500;
/** Upper bound on a typed list of own domains, whatever the inbox count. */
export const MAX_OWN_DOMAINS = 1_000;

export const DOMAIN_CHOICES = ["buy", "own"] as const;
export type DomainChoice = (typeof DOMAIN_CHOICES)[number];

export type MailboxOrderPrices = Pick<
  InfrastructureContent,
  | "inboxPriceCents"
  | "inboxMinimum"
  | "domainPricePerYearCents"
  | "setupFeeCents"
  | "inboxesPerDomainMin"
  | "inboxesPerDomainMax"
>;

export interface MailboxOrderSelection {
  googleInboxes: number;
  microsoftInboxes: number;
  domainChoice: DomainChoice;
  /** "buy" only: how many domains we buy. */
  domainCount: number;
  /** "own" only: how many distinct, valid domains they listed. */
  ownDomainCount: number;
}

export interface DomainRange {
  /** ceil(total / inboxesPerDomainMax): the fewest domains the inboxes fit on. */
  min: number;
  /** floor(total / inboxesPerDomainMin), at least `min`: the most domains we buy for them. */
  max: number;
  /** The middle of the range, clamped to it. */
  suggested: number;
}

export interface MailboxOrderTotals {
  totalInboxes: number;
  /** Domains we buy; 0 for "own". */
  boughtDomains: number;
  monthlyCents: number;
  domainsPerYearCents: number;
  setupFeeCents: number;
  firstInvoiceCents: number;
}

export type MailboxOrderRuleField = "googleInboxes" | "microsoftInboxes" | "inboxes" | "domainCount" | "ownDomains";

export const LARGER_ORDER_MESSAGE = "For larger orders, book a call";

function isCount(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

export function domainRange(totalInboxes: number, prices: MailboxOrderPrices): DomainRange {
  if (totalInboxes <= 0) return { min: 0, max: 0, suggested: 0 };
  const min = Math.max(1, Math.ceil(totalInboxes / prices.inboxesPerDomainMax));
  // floor, not ceil: ceil let 5 inboxes go on 2 domains (2.5 a domain),
  // below the stated minimum. When the floor drops under `min` (a total no
  // split can keep inside the ratio), `min` wins.
  const max = Math.max(min, Math.floor(totalInboxes / prices.inboxesPerDomainMin));
  // Integer maths for the middle: total / ((min + max) / 2) = 2 * total / (min + max).
  const middle = Math.ceil((2 * totalInboxes) / (prices.inboxesPerDomainMin + prices.inboxesPerDomainMax));
  return { min, max, suggested: Math.min(max, Math.max(min, middle)) };
}

/** "We recommend 3 to 5 inboxes per domain.", with the saved numbers. */
export function domainRatioMessage(prices: MailboxOrderPrices): string {
  return `We recommend ${prices.inboxesPerDomainMin} to ${prices.inboxesPerDomainMax} inboxes per domain.`;
}

/** Every rule the order breaks, keyed by field. Empty when the order is valid. */
export function mailboxOrderRuleErrors(
  selection: MailboxOrderSelection,
  prices: MailboxOrderPrices,
): Partial<Record<MailboxOrderRuleField, string>> {
  const errors: Partial<Record<MailboxOrderRuleField, string>> = {};
  const { googleInboxes, microsoftInboxes } = selection;

  for (const [field, value] of [
    ["googleInboxes", googleInboxes],
    ["microsoftInboxes", microsoftInboxes],
  ] as const) {
    if (!isCount(value)) errors[field] = "Enter a whole number";
    else if (value > MAX_INBOXES_PER_PROVIDER) errors[field] = LARGER_ORDER_MESSAGE;
  }
  if (errors.googleInboxes || errors.microsoftInboxes) return errors;

  const total = googleInboxes + microsoftInboxes;
  if (total < prices.inboxMinimum) {
    errors.inboxes = `Order at least ${prices.inboxMinimum} inboxes in total.`;
    return errors;
  }

  const range = domainRange(total, prices);
  if (selection.domainChoice === "buy") {
    if (!isCount(selection.domainCount) || selection.domainCount < range.min || selection.domainCount > range.max) {
      errors.domainCount =
        range.min === range.max
          ? `For ${total} inboxes, choose ${range.min} ${range.min === 1 ? "domain" : "domains"}. ${domainRatioMessage(prices)}`
          : `For ${total} inboxes, choose ${range.min} to ${range.max} domains. ${domainRatioMessage(prices)}`;
    }
  } else if (selection.ownDomainCount < range.min) {
    errors.ownDomains = `For ${total} inboxes, list at least ${range.min} ${range.min === 1 ? "domain" : "domains"}. ${domainRatioMessage(prices)}`;
  } else if (selection.ownDomainCount > MAX_OWN_DOMAINS) {
    errors.ownDomains = LARGER_ORDER_MESSAGE;
  }
  return errors;
}

/** The order's totals in cents. Meaningful once `mailboxOrderRuleErrors()` is empty. */
export function mailboxOrderTotals(selection: MailboxOrderSelection, prices: MailboxOrderPrices): MailboxOrderTotals {
  const totalInboxes = Math.max(0, selection.googleInboxes || 0) + Math.max(0, selection.microsoftInboxes || 0);
  const boughtDomains = selection.domainChoice === "buy" ? Math.max(0, selection.domainCount || 0) : 0;
  const monthlyCents = totalInboxes * prices.inboxPriceCents;
  const domainsPerYearCents = boughtDomains * prices.domainPricePerYearCents;
  const setupFeeCents = prices.setupFeeCents;
  return {
    totalInboxes,
    boughtDomains,
    monthlyCents,
    domainsPerYearCents,
    setupFeeCents,
    firstInvoiceCents: monthlyCents + domainsPerYearCents + setupFeeCents,
  };
}
