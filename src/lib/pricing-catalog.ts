import type { ServicePricing, ServiceSlug } from "@/components/public/services-data";

/**
 * Centralized, typed catalog of every priced offer Outbound BD sells. This
 * is the single source of truth for pricing guidance shown on /pricing and
 * quoted into the "Request a Proposal" contact flow — Outbound BD is a
 * consultation-led agency, not a self-serve checkout, so these figures are
 * starting points confirmed during scoping, not live purchasable prices.
 * All money is stored in integer cents to avoid floating-point rounding
 * issues.
 *
 * The constants below are the TS defaults of the `pricing` content block:
 * names, prices, setup fees, taglines, features and notes can be edited
 * from /admin/content/pricing (src/lib/site-content/pricing.ts). Pages
 * read the live catalog with `resolvePricing(await getSiteContent("pricing"))`
 * and pass it to the helpers below, which therefore take the plans or
 * offers as a parameter instead of reading these constants. Ids, kinds,
 * related services, categories, units, MANAGED_OUTREACH_INCLUSIONS and
 * PLAN_COMPARISON_ROWS stay code-only.
 */

export type ServiceInterest = ServiceSlug | "not-sure";

export type ManagedPlanId = "launch" | "growth" | "scale";

export type ManagedPlan = {
  kind: "managed-plan";
  id: ManagedPlanId;
  name: string;
  /** `null` means "Contact for price" — no public starting number for this tier. */
  monthlyPriceCents: number | null;
  setupPriceCents: number;
  tagline: string;
  /** Optional plain lead-in shown above the bullets, e.g. "Everything in Launch, plus:". */
  featuresIntro?: string;
  /** Rendered as the plan card's bullet list, in order. */
  features: string[];
  relatedServiceSlug: ServiceInterest;
};

export type OneTimeCategoryId = "deliverability" | "infrastructure-setup";

export type OneTimeOffer = {
  kind: "one-time-offer";
  id: string;
  category: OneTimeCategoryId;
  name: string;
  priceCents: number;
  /** `true` renders the price as a starting point ("from $499"). */
  priceFrom?: boolean;
  unit: string;
  relatedServiceSlug: ServiceInterest;
};

export type CatalogEntry = ManagedPlan | OneTimeOffer;

// Every inclusion below is part of every Managed Outreach plan — the tiers
// differ in scope (campaigns/leads/inboxes), not in which disciplines are
// covered.
export const MANAGED_OUTREACH_INCLUSIONS = [
  "Domains, inboxes and sending tools",
  "Targeting & ICP definition",
  "Verified leads",
  "Copywriting for every sequence",
  "Full infrastructure setup",
  "Ongoing campaign management",
  "Deliverability monitoring",
  "Continuous optimization",
  "Weekly reporting",
] as const;

/** Short tools-included line for pricing summaries (home teaser, /agencies). */
export const PLAN_TOOLS_INCLUDED_NOTE =
  "Domains, inboxes and sending tools included. No extra tool bills.";

/** Shown once, centered under the plan cards on /pricing; applies to every plan. */
export const PRICING_PLAN_NOTES = [
  "Domains, inboxes and sending tools included on every plan. No extra tool bills.",
  "Bonus: free audit of your main email domain and an inbox placement test before launch.",
  "Agencies: white-label reports with your branding on every plan.",
] as const;

/** Commercial terms shown under the plan cards on /pricing. */
export const PRICING_TERMS = [
  "No minimum contract. Month to month.",
  "Setup fee paid upfront. Monthly fee paid at the start of each month.",
  "Campaigns go live in about 3 weeks, including warm-up.",
] as const;

// Rendered in this order (Launch, Growth, Scale); Growth is the highlighted
// "Recommended" card (see pricing-plan-card.tsx).
export const MANAGED_PLANS: ManagedPlan[] = [
  {
    kind: "managed-plan",
    id: "launch",
    name: "Launch",
    monthlyPriceCents: 50000,
    setupPriceCents: 50000,
    tagline: "For one offer and one target market.",
    features: [
      "Cold email",
      "About 15 inboxes, fully set up and warmed",
      "Up to 2,500 new prospects a month, verified",
      "1 campaign with tested copy",
      "Reply handling and lead tagging",
      "Weekly report",
      "Email support",
    ],
    relatedServiceSlug: "cold-email-outreach",
  },
  {
    kind: "managed-plan",
    id: "growth",
    name: "Growth",
    monthlyPriceCents: 100000,
    setupPriceCents: 50000,
    tagline: "For B2B teams that want a steady flow of meetings from email and LinkedIn.",
    featuresIntro: "Everything in Launch, plus:",
    features: [
      "Cold email + LinkedIn outreach (1 profile)",
      "About 30 inboxes",
      "Up to 5,000 new prospects a month",
      "2 campaigns with A/B testing",
      "Reply handling and meeting booking",
      "Weekly report + monthly strategy call",
    ],
    relatedServiceSlug: "cold-email-outreach",
  },
  {
    kind: "managed-plan",
    id: "scale",
    name: "Scale",
    monthlyPriceCents: 200000,
    setupPriceCents: 75000,
    tagline: "For agencies and teams running several offers or markets.",
    featuresIntro: "Everything in Growth, plus:",
    features: [
      "Cold email + LinkedIn outreach (2 profiles)",
      "60+ inboxes",
      "Up to 10,000 new prospects a month",
      "Multiple ideal customer profiles and markets",
      "Weekly report + weekly call",
      "Slack or WhatsApp support",
    ],
    relatedServiceSlug: "cold-email-outreach",
  },
];

export const ONE_TIME_CATEGORIES: { id: OneTimeCategoryId; label: string }[] = [
  { id: "deliverability", label: "Deliverability" },
  { id: "infrastructure-setup", label: "Infrastructure setup" },
];

export const ONE_TIME_OFFERS: OneTimeOffer[] = [
  {
    kind: "one-time-offer",
    id: "deliverability-audit",
    category: "deliverability",
    name: "Deliverability Audit + Fix Plan",
    priceCents: 29900,
    unit: "one-time",
    relatedServiceSlug: "email-deliverability",
  },
  {
    kind: "one-time-offer",
    id: "infra-setup",
    category: "infrastructure-setup",
    name: "Infrastructure Setup (domains, inboxes, DNS, warm-up)",
    priceCents: 49900,
    priceFrom: true,
    unit: "one-time",
    relatedServiceSlug: "email-infrastructure",
  },
];

export const CATALOG: CatalogEntry[] = [...MANAGED_PLANS, ...ONE_TIME_OFFERS];

export function getCatalogEntryById(id: string, catalog: readonly CatalogEntry[]): CatalogEntry | undefined {
  return catalog.find((entry) => entry.id === id);
}

export function getOneTimeOffersByCategory(
  category: OneTimeCategoryId,
  offers: readonly OneTimeOffer[],
): OneTimeOffer[] {
  return offers.filter((offer) => offer.category === category);
}

/** Formats integer cents as a whole-dollar USD string, e.g. 39900 -> "$399". */
export function formatPriceCents(cents: number): string {
  const dollars = cents / 100;
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: dollars % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** A one-time offer's display price, e.g. "$299" or "from $499". */
export function formatOfferPrice(offer: OneTimeOffer): string {
  const price = formatPriceCents(offer.priceCents);
  return offer.priceFrom ? `from ${price}` : price;
}

/** Short human summary for a catalog entry, used to prefill the contact form. */
export function getCatalogPrefillNote(entry: CatalogEntry): string {
  if (entry.kind === "managed-plan") {
    const priceDescription =
      entry.monthlyPriceCents === null
        ? "custom pricing"
        : `${formatPriceCents(entry.monthlyPriceCents)}/month + ${formatPriceCents(entry.setupPriceCents)} setup`;
    return `Interested in the ${entry.name} plan (${priceDescription}).`;
  }
  return `Interested in ${entry.name} (${formatOfferPrice(entry)}, ${entry.unit}).`;
}

/**
 * The lowest numeric monthly price across every managed plan, in integer
 * cents (e.g. the /agencies landing page's margin math) — reads from the
 * catalog rather than a hardcoded figure, so a future price change here
 * doesn't require a second edit elsewhere. A plan with
 * `monthlyPriceCents: null` ("Contact for price") is excluded from the
 * comparison, same as it's excluded from display everywhere else.
 */
export function getStartingMonthlyPriceCents(plans: readonly ManagedPlan[]): number {
  const numericPrices = plans.map((plan) => plan.monthlyPriceCents).filter(
    (cents): cents is number => cents !== null,
  );
  return Math.min(...numericPrices);
}

/** `getStartingMonthlyPriceCents()`, formatted for "Plans start at X/month" copy. */
export function getStartingMonthlyPriceLabel(plans: readonly ManagedPlan[]): string {
  return formatPriceCents(getStartingMonthlyPriceCents(plans));
}

/** Builds the validated /contact query string for a catalog entry's
 * "Request a Proposal" CTA. */
export function getCatalogContactHref(entry: CatalogEntry): string {
  const params = new URLSearchParams({
    service: entry.relatedServiceSlug,
    plan: entry.id,
  });
  return `/contact?${params.toString()}`;
}

/**
 * The pricing teaser line on each /services/[slug] page. Read from the plan
 * catalog so prices never drift: "every-plan" services start at the lowest
 * plan price; "linkedin-plans" names only the plans that list LinkedIn.
 */
export function getServicePricingLine(pricing: ServicePricing, managedPlans: readonly ManagedPlan[]): string {
  if (pricing === "every-plan") {
    return `Included in every managed plan from ${getStartingMonthlyPriceLabel(managedPlans)} a month.`;
  }
  const plans = managedPlans.filter(
    (plan): plan is ManagedPlan & { monthlyPriceCents: number } =>
      plan.monthlyPriceCents !== null && plan.features.some((feature) => /linkedin/i.test(feature)),
  );
  const names = plans.map((plan) => plan.name).join(" and ");
  const from = Math.min(...plans.map((plan) => plan.monthlyPriceCents));
  return `Included in the ${names} plans from ${formatPriceCents(from)} a month.`;
}

export type PlanComparisonRow = {
  label: string;
  values: Record<ManagedPlanId, string>;
};

/**
 * The "Compare plans" table under the plan cards on /pricing. Every value
 * is quoted from the plans' own `features` above (Growth and Scale inherit
 * the plan before them: "Everything in Launch, plus:"), never new wording;
 * tests/lib/pricing-catalog.test.ts checks each one against MANAGED_PLANS.
 */
export const PLAN_COMPARISON_ROWS: PlanComparisonRow[] = [
  {
    label: "Channels",
    values: {
      launch: "Cold email",
      growth: "Cold email + LinkedIn outreach (1 profile)",
      scale: "Cold email + LinkedIn outreach (2 profiles)",
    },
  },
  {
    label: "Inboxes",
    values: { launch: "About 15", growth: "About 30", scale: "60+" },
  },
  {
    label: "New prospects per month",
    values: { launch: "Up to 2,500", growth: "Up to 5,000", scale: "Up to 10,000" },
  },
  {
    label: "Campaigns",
    values: {
      launch: "1 campaign with tested copy",
      growth: "2 campaigns with A/B testing",
      scale: "Multiple ideal customer profiles and markets",
    },
  },
  {
    label: "Reply handling",
    values: {
      launch: "Reply handling and lead tagging",
      growth: "Reply handling and meeting booking",
      scale: "Reply handling and meeting booking",
    },
  },
  {
    label: "Reporting",
    values: {
      launch: "Weekly report",
      growth: "Weekly report + monthly strategy call",
      scale: "Weekly report + weekly call",
    },
  },
  {
    label: "Support",
    values: { launch: "Email", growth: "Email", scale: "Slack or WhatsApp support" },
  },
];
