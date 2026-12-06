import { z } from "zod";

import {
  MANAGED_PLANS,
  ONE_TIME_OFFERS,
  PRICING_PLAN_NOTES,
  PRICING_TERMS,
  type ManagedPlan,
  type ManagedPlanId,
  type OneTimeOffer,
} from "@/lib/pricing-catalog";

/**
 * The `pricing` content block: the editable parts of the pricing catalog.
 * The TS default comes from `src/lib/pricing-catalog.ts`; staff can edit
 * it from `/admin/content/pricing`.
 *
 * Editable: each managed plan's name, monthly price (or "Contact for
 * price"), setup fee, tagline, features intro and features; each one-time
 * offer's name, price and "from" flag; the notes and the terms under the
 * plan cards. Everything else stays in code: plan and offer ids (contact
 * links, `?plan=` prefill and Client records use them), which plans and
 * offers exist and their order, `kind`, related service, offer category
 * and unit, the "Included in every plan" list, and the comparison table.
 * Money is integer cents. Client-safe (no server imports).
 */

export const MAX_PRICE_CENTS = 10_000_000; // $100,000
export const MAX_NAME_LENGTH = 80;
export const MAX_TAGLINE_LENGTH = 200;
export const MAX_FEATURE_LENGTH = 160;
export const MAX_LIST_ITEMS = 15;
export const MAX_NOTE_LENGTH = 300;

const centsSchema = z
  .number("Enter an amount")
  .int("Use whole cents")
  .min(0, "Amount can't be negative")
  .max(MAX_PRICE_CENTS, "Amount is too large");

const text = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Keep it under ${max} characters`);

const planSchema = z.strictObject({
  id: z.string(),
  name: text(MAX_NAME_LENGTH, "Enter a plan name"),
  /** `null` shows "Contact for price". */
  monthlyPriceCents: centsSchema.nullable(),
  setupPriceCents: centsSchema,
  tagline: text(MAX_TAGLINE_LENGTH, "Enter a tagline"),
  /** Empty means no lead-in line above the features. */
  featuresIntro: z.string().trim().max(MAX_TAGLINE_LENGTH, `Keep it under ${MAX_TAGLINE_LENGTH} characters`),
  features: z
    .array(text(MAX_FEATURE_LENGTH, "Enter the feature or remove it"))
    .min(1, "Add at least one feature")
    .max(MAX_LIST_ITEMS, `At most ${MAX_LIST_ITEMS} features`),
});

const offerSchema = z.strictObject({
  id: z.string(),
  name: text(MAX_NAME_LENGTH * 2, "Enter a name"),
  priceCents: centsSchema,
  /** Shows the price as "from $499". */
  priceFrom: z.boolean(),
});

const notesSchema = z
  .array(text(MAX_NOTE_LENGTH, "Enter the text or remove the line"))
  .max(MAX_LIST_ITEMS, `At most ${MAX_LIST_ITEMS} lines`);

export type PricingPlanContent = z.infer<typeof planSchema>;
export type PricingOfferContent = z.infer<typeof offerSchema>;

function planToContent(plan: ManagedPlan): PricingPlanContent {
  return {
    id: plan.id,
    name: plan.name,
    monthlyPriceCents: plan.monthlyPriceCents,
    setupPriceCents: plan.setupPriceCents,
    tagline: plan.tagline,
    featuresIntro: plan.featuresIntro ?? "",
    features: [...plan.features],
  };
}

function offerToContent(offer: OneTimeOffer): PricingOfferContent {
  return { id: offer.id, name: offer.name, priceCents: offer.priceCents, priceFrom: offer.priceFrom === true };
}

/** Code order, code ids: saved entries for unknown ids are dropped, missing ones come from the code. */
function alignWithCode<T extends { id: string }>(saved: T[], code: readonly { id: string }[], fallback: (index: number) => T): T[] {
  return code.map((entry, index) => saved.find((item) => item.id === entry.id) ?? fallback(index));
}

export const pricingContentSchema = z
  .strictObject({
    plans: z.array(planSchema).max(10),
    oneTimeOffers: z.array(offerSchema).max(20),
    planNotes: notesSchema,
    terms: notesSchema,
  })
  .transform((content) => ({
    ...content,
    plans: alignWithCode(content.plans, MANAGED_PLANS, (index) => planToContent(MANAGED_PLANS[index])),
    oneTimeOffers: alignWithCode(content.oneTimeOffers, ONE_TIME_OFFERS, (index) => offerToContent(ONE_TIME_OFFERS[index])),
  }))
  .refine(
    (content) => content.plans.some((plan) => plan.monthlyPriceCents !== null),
    { message: "At least one plan needs a monthly price (the site quotes the lowest one)", path: ["plans"] },
  );

export type PricingContent = z.output<typeof pricingContentSchema>;

/** The TS default: exactly what pricing-catalog.ts says. */
export const PRICING_DEFAULT: PricingContent = {
  plans: MANAGED_PLANS.map(planToContent),
  oneTimeOffers: ONE_TIME_OFFERS.map(offerToContent),
  planNotes: [...PRICING_PLAN_NOTES],
  terms: [...PRICING_TERMS],
};

/** The live catalog pages render: code entries with the saved editable fields laid over them. */
export interface PricingCatalogView {
  managedPlans: ManagedPlan[];
  oneTimeOffers: OneTimeOffer[];
  planNotes: readonly string[];
  terms: readonly string[];
}

export function resolvePricing(content: PricingContent): PricingCatalogView {
  const managedPlans = MANAGED_PLANS.map((plan): ManagedPlan => {
    const saved = content.plans.find((entry) => entry.id === plan.id);
    if (!saved) return plan;
    const resolved: ManagedPlan = {
      kind: plan.kind,
      id: plan.id,
      relatedServiceSlug: plan.relatedServiceSlug,
      name: saved.name,
      monthlyPriceCents: saved.monthlyPriceCents,
      setupPriceCents: saved.setupPriceCents,
      tagline: saved.tagline,
      features: [...saved.features],
    };
    if (saved.featuresIntro) resolved.featuresIntro = saved.featuresIntro;
    return resolved;
  });
  const oneTimeOffers = ONE_TIME_OFFERS.map((offer): OneTimeOffer => {
    const saved = content.oneTimeOffers.find((entry) => entry.id === offer.id);
    if (!saved) return offer;
    const resolved: OneTimeOffer = {
      kind: offer.kind,
      id: offer.id,
      category: offer.category,
      unit: offer.unit,
      relatedServiceSlug: offer.relatedServiceSlug,
      name: saved.name,
      priceCents: saved.priceCents,
    };
    if (saved.priceFrom) resolved.priceFrom = true;
    return resolved;
  });
  return { managedPlans, oneTimeOffers, planNotes: content.planNotes, terms: content.terms };
}

/** Plan ids in code order, for editors that show one card per plan. */
export const PRICING_PLAN_IDS: readonly ManagedPlanId[] = MANAGED_PLANS.map((plan) => plan.id);
