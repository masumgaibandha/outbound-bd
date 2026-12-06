import { describe, expect, it } from "vitest";

import {
  formatOfferPrice,
  formatPriceCents,
  getCatalogPrefillNote,
  getStartingMonthlyPriceLabel,
  MANAGED_PLANS,
  PLAN_COMPARISON_ROWS,
  ONE_TIME_OFFERS,
  type ManagedPlan,
} from "@/lib/pricing-catalog";

describe("MANAGED_PLANS — current pricing", () => {
  it("lists Launch, Growth, Scale in display order", () => {
    expect(MANAGED_PLANS.map((plan) => plan.id)).toEqual(["launch", "growth", "scale"]);
  });

  it("Launch is $500/month + $500 setup, Growth $1,000 + $500, Scale $2,000 + $750", () => {
    const byId = Object.fromEntries(MANAGED_PLANS.map((plan) => [plan.id, plan]));
    expect(byId.launch).toMatchObject({ monthlyPriceCents: 50000, setupPriceCents: 50000 });
    expect(byId.growth).toMatchObject({ monthlyPriceCents: 100000, setupPriceCents: 50000 });
    expect(byId.scale).toMatchObject({ monthlyPriceCents: 200000, setupPriceCents: 75000 });
  });
});

describe("ONE_TIME_OFFERS — current offers", () => {
  it("has only the deliverability audit ($299) and infrastructure setup (from $499)", () => {
    expect(ONE_TIME_OFFERS.map((offer) => [offer.name, formatOfferPrice(offer)])).toEqual([
      ["Deliverability Audit + Fix Plan", "$299"],
      ["Infrastructure Setup (domains, inboxes, DNS, warm-up)", "from $499"],
    ]);
  });
});

describe("getStartingMonthlyPriceLabel", () => {
  it("reads the lowest numeric monthly price, excluding any null (Contact for price) tier", () => {
    expect(getStartingMonthlyPriceLabel(MANAGED_PLANS)).toBe("$500");
  });
});

describe("getCatalogPrefillNote — null price handling", () => {
  it("renders 'custom pricing' for a plan with monthlyPriceCents: null, instead of throwing or printing 'null'", () => {
    const contactForPricePlan: ManagedPlan = {
      kind: "managed-plan",
      id: "scale",
      name: "Scale",
      monthlyPriceCents: null,
      setupPriceCents: 59900,
      tagline: "For high volume or multiple clients.",
      features: ["10+ domains and 50 to 100+ inboxes, split across Google Workspace and Microsoft 365"],
      relatedServiceSlug: "cold-email-outreach",
    };
    const note = getCatalogPrefillNote(contactForPricePlan);
    expect(note).toContain("custom pricing");
    expect(note).not.toMatch(/null/i);
  });

  it("still renders a normal price description for a numerically-priced plan", () => {
    const launch = MANAGED_PLANS.find((plan) => plan.id === "launch")!;
    const note = getCatalogPrefillNote(launch);
    expect(note).toContain(formatPriceCents(launch.monthlyPriceCents!));
    expect(note).toContain(formatPriceCents(launch.setupPriceCents));
  });
});

describe("PLAN_COMPARISON_ROWS", () => {
  it("has the seven requested rows in order", () => {
    expect(PLAN_COMPARISON_ROWS.map((row) => row.label)).toEqual([
      "Channels",
      "Inboxes",
      "New prospects per month",
      "Campaigns",
      "Reply handling",
      "Reporting",
      "Support",
    ]);
  });

  it("quotes every value from that plan's features or an earlier plan's (Everything in X, plus)", () => {
    MANAGED_PLANS.forEach((plan, index) => {
      const inherited = MANAGED_PLANS.slice(0, index + 1).flatMap((entry) => entry.features);
      for (const row of PLAN_COMPARISON_ROWS) {
        const value = row.values[plan.id];
        expect(
          inherited.some((feature) => feature.includes(value)),
          `${plan.name} / ${row.label}: "${value}"`,
        ).toBe(true);
      }
    });
  });
});

describe("Support", () => {
  it("Launch lists email support (Growth inherits it); the Support row says Email, Email, Slack or WhatsApp", () => {
    expect(MANAGED_PLANS.find((plan) => plan.id === "launch")?.features).toContain("Email support");
    expect(PLAN_COMPARISON_ROWS.find((row) => row.label === "Support")?.values).toEqual({
      launch: "Email",
      growth: "Email",
      scale: "Slack or WhatsApp support",
    });
  });
});
