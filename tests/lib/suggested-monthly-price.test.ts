import { describe, expect, it } from "vitest";

import { suggestedMonthlyCentsByPlan } from "@/lib/agency-admin/suggested-monthly-price";
import { MANAGED_PLANS } from "@/lib/pricing-catalog";

describe("suggestedMonthlyCentsByPlan", () => {
  it("maps LAUNCH/GROWTH/SCALE to the catalog plans' monthly prices", () => {
    const byId = Object.fromEntries(MANAGED_PLANS.map((plan) => [plan.id, plan.monthlyPriceCents]));
    expect(suggestedMonthlyCentsByPlan(MANAGED_PLANS)).toEqual({
      LAUNCH: byId.launch,
      GROWTH: byId.growth,
      SCALE: byId.scale,
    });
  });

  it("uses whatever plans it is given and skips a plan with no numeric price", () => {
    const plans = MANAGED_PLANS.map((plan) =>
      plan.id === "launch"
        ? { ...plan, monthlyPriceCents: 45_000 }
        : plan.id === "scale"
          ? { ...plan, monthlyPriceCents: null }
          : plan,
    );
    const suggested = suggestedMonthlyCentsByPlan(plans);
    expect(suggested.LAUNCH).toBe(45_000);
    expect("SCALE" in suggested).toBe(false);
    expect("CUSTOM" in suggested).toBe(false);
  });
});
