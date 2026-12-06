import { describe, expect, it } from "vitest";

import { resolveContactPrefill } from "@/lib/contact-prefill";
import {
  MANAGED_PLANS,
  ONE_TIME_OFFERS,
  PRICING_PLAN_NOTES,
  PRICING_TERMS,
  getServicePricingLine,
  getStartingMonthlyPriceLabel,
} from "@/lib/pricing-catalog";
import { PRICING_DEFAULT, pricingContentSchema, resolvePricing, type PricingContent } from "@/lib/site-content/pricing";

function edited(): PricingContent {
  return structuredClone(PRICING_DEFAULT);
}

describe("pricing block", () => {
  it("defaults to exactly what pricing-catalog.ts says", () => {
    const view = resolvePricing(PRICING_DEFAULT);
    expect(view.managedPlans).toEqual(MANAGED_PLANS);
    expect(view.oneTimeOffers).toEqual(ONE_TIME_OFFERS);
    expect(view.planNotes).toEqual(PRICING_PLAN_NOTES);
    expect(view.terms).toEqual(PRICING_TERMS);
    expect(pricingContentSchema.parse(PRICING_DEFAULT)).toEqual(PRICING_DEFAULT);
  });

  it("lays saved names, prices, taglines, features and notes over the code entries", () => {
    const content = edited();
    content.plans[0] = {
      ...content.plans[0],
      name: "Starter",
      monthlyPriceCents: 45_000,
      setupPriceCents: 0,
      tagline: " New tagline ",
      featuresIntro: "",
      features: ["One", "Two"],
    };
    content.plans[1].featuresIntro = "";
    content.oneTimeOffers[1] = { ...content.oneTimeOffers[1], name: "Setup", priceCents: 59_900, priceFrom: false };
    content.planNotes = ["Only note"];
    content.terms = [];

    const view = resolvePricing(pricingContentSchema.parse(content));
    expect(view.managedPlans[0]).toEqual({
      kind: "managed-plan",
      id: "launch",
      relatedServiceSlug: "cold-email-outreach",
      name: "Starter",
      monthlyPriceCents: 45_000,
      setupPriceCents: 0,
      tagline: "New tagline",
      features: ["One", "Two"],
    });
    expect(view.managedPlans[1]).not.toHaveProperty("featuresIntro");
    expect(view.oneTimeOffers[1]).toEqual({ ...ONE_TIME_OFFERS[1], name: "Setup", priceCents: 59_900, priceFrom: undefined });
    expect(view.oneTimeOffers[1]).not.toHaveProperty("priceFrom");
    expect(view.planNotes).toEqual(["Only note"]);
    expect(view.terms).toEqual([]);

    expect(getStartingMonthlyPriceLabel(view.managedPlans)).toBe("$450");
    expect(getServicePricingLine("every-plan", view.managedPlans)).toBe("Included in every managed plan from $450 a month.");
    const prefill = resolveContactPrefill({ plan: "launch" }, [...view.managedPlans, ...view.oneTimeOffers]);
    expect(prefill.selectedPlanName).toBe("Starter");
    expect(prefill.initialGoals).toBe("Interested in the Starter plan ($450/month + $0 setup).");
  });

  it("keeps code ids and order: unknown ids dropped, missing ones filled from the code", () => {
    const content = edited();
    const [launch, growth] = content.plans;
    const parsed = pricingContentSchema.parse({
      ...content,
      plans: [{ ...growth, name: "Growth 2" }, { ...launch, id: "enterprise" }],
      oneTimeOffers: [],
    });
    expect(parsed.plans.map((plan) => plan.id)).toEqual(["launch", "growth", "scale"]);
    expect(parsed.plans[0]).toEqual(PRICING_DEFAULT.plans[0]);
    expect(parsed.plans[1].name).toBe("Growth 2");
    expect(parsed.oneTimeOffers).toEqual(PRICING_DEFAULT.oneTimeOffers);
  });

  it("allows Contact for price on some plans but not all", () => {
    const some = edited();
    some.plans[2].monthlyPriceCents = null;
    expect(resolvePricing(pricingContentSchema.parse(some)).managedPlans[2].monthlyPriceCents).toBeNull();

    const all = edited();
    for (const plan of all.plans) plan.monthlyPriceCents = null;
    const result = pricingContentSchema.safeParse(all);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["plans"]);
  });

  it.each([
    ["fractional cents", (c: PricingContent) => (c.plans[0].monthlyPriceCents = 500.5)],
    ["a negative setup fee", (c: PricingContent) => (c.plans[0].setupPriceCents = -1)],
    ["a price over $100,000", (c: PricingContent) => (c.oneTimeOffers[0].priceCents = 10_000_001)],
    ["a price as a string", (c: PricingContent) => ((c.plans[0] as { setupPriceCents: unknown }).setupPriceCents = "500")],
    ["an empty name", (c: PricingContent) => (c.plans[0].name = " ")],
    ["no features", (c: PricingContent) => (c.plans[0].features = [])],
    ["an empty feature", (c: PricingContent) => (c.plans[0].features = ["Ok", " "])],
    ["an empty note line", (c: PricingContent) => (c.planNotes = [""])],
    ["an extra field", (c: PricingContent) => Object.assign(c.plans[0], { relatedServiceSlug: "lead-generation" })],
  ])("rejects %s", (_name, mutate) => {
    const content = edited();
    mutate(content);
    expect(pricingContentSchema.safeParse(content).success).toBe(false);
  });
});
