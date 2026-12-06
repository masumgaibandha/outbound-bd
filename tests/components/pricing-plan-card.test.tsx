// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ComparePlansTable } from "@/components/public/compare-plans-table";
import { PricingPlanCard } from "@/components/public/pricing-plan-card";
import { STRATEGY_CALL_HREF, STRATEGY_CALL_LINK_PROPS } from "@/components/public/site-config";
import { MANAGED_PLANS, PLAN_COMPARISON_ROWS, PRICING_PLAN_NOTES, type ManagedPlan } from "@/lib/pricing-catalog";

const basePlan: ManagedPlan = {
  kind: "managed-plan",
  id: "launch",
  name: "Launch",
  monthlyPriceCents: 50000,
  setupPriceCents: 50000,
  tagline: "For one offer and one target market.",
  features: [
    "About 15 inboxes, fully set up and warmed",
    "Up to 2,500 new prospects a month, verified",
  ],
  relatedServiceSlug: "cold-email-outreach",
};

describe("PricingPlanCard", () => {
  it("renders the formatted monthly price and setup fee for a numerically-priced plan", () => {
    render(<PricingPlanCard plan={basePlan} />);
    expect(screen.getByText("$500")).toBeInTheDocument();
    expect(screen.getByText("/month")).toBeInTheDocument();
    expect(screen.getByText("+ $500 one-time setup")).toBeInTheDocument();
  });

  it("links its 'Book a call' button to the shared booking URL, opening safely in a new tab", () => {
    render(<PricingPlanCard plan={basePlan} />);
    const link = screen.getByRole("link", { name: "Book a call" });
    expect(link).toHaveAttribute("href", STRATEGY_CALL_HREF);
    expect(link).toHaveAttribute("target", STRATEGY_CALL_LINK_PROPS.target);
    expect(link).toHaveAttribute("rel", STRATEGY_CALL_LINK_PROPS.rel);
    expect(screen.queryByText("Request a Proposal")).not.toBeInTheDocument();
  });

  it("keeps the plan-wide notes out of the card (they render once under the cards)", () => {
    render(<PricingPlanCard plan={basePlan} />);
    for (const note of PRICING_PLAN_NOTES) {
      expect(screen.queryByText(note)).not.toBeInTheDocument();
    }
  });

  it("marks Growth as Recommended and renders its features intro", () => {
    render(<PricingPlanCard plan={{ ...basePlan, id: "growth", featuresIntro: "Everything in Launch, plus:" }} />);
    expect(screen.getByText("Recommended")).toBeInTheDocument();
    expect(screen.getByText("Everything in Launch, plus:")).toBeInTheDocument();
  });

  it("renders 'Contact for price' and no '/month' or setup line when monthlyPriceCents is null", () => {
    render(<PricingPlanCard plan={{ ...basePlan, id: "scale", monthlyPriceCents: null }} />);
    expect(screen.getByText("Contact for price")).toBeInTheDocument();
    expect(screen.queryByText("/month")).not.toBeInTheDocument();
    expect(screen.queryByText(/one-time setup/)).not.toBeInTheDocument();
    expect(screen.getByText("Custom setup, scoped on a call")).toBeInTheDocument();
  });
});

describe("ComparePlansTable", () => {
  it("renders one column per plan and one row per comparison row, with values from the catalog", () => {
    render(<ComparePlansTable plans={MANAGED_PLANS} />);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "Feature",
      "Launch$500/month",
      "RecommendedGrowth$1,000/month",
      "Scale$2,000/month",
    ]);
    expect(within(table).getAllByRole("rowheader").map((th) => th.textContent)).toEqual(
      PLAN_COMPARISON_ROWS.map((row) => row.label),
    );
    for (const row of PLAN_COMPARISON_ROWS) {
      const cells = within(within(table).getByRole("rowheader", { name: row.label }).closest("tr")!).getAllByRole(
        "cell",
      );
      expect(cells.map((cell) => cell.textContent)).toEqual(
        MANAGED_PLANS.map((plan) => row.values[plan.id]),
      );
    }
  });

  it("scrolls sideways below lg and sticks its header under the site header from lg", () => {
    render(<ComparePlansTable plans={MANAGED_PLANS} />);
    const region = screen.getByRole("region", { name: "Compare plans" });
    expect(region.className).toContain("overflow-x-auto");
    expect(region.className).toContain("lg:overflow-visible");
    for (const th of screen.getAllByRole("columnheader").slice(1)) {
      expect(th.className).toContain("lg:sticky");
      expect(th.className).toContain("lg:top-20");
    }
  });
});
