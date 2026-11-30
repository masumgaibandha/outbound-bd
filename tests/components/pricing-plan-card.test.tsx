// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PricingPlanCard } from "@/components/public/pricing-plan-card";
import { PLAN_BONUS, PLAN_TOOLS_INCLUDED_NOTE, type ManagedPlan } from "@/lib/pricing-catalog";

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

  it("shows the tools-included note and the pre-launch bonus on every plan", () => {
    render(<PricingPlanCard plan={basePlan} />);
    expect(screen.getByText(PLAN_TOOLS_INCLUDED_NOTE)).toBeInTheDocument();
    expect(screen.getByText(PLAN_BONUS)).toBeInTheDocument();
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
