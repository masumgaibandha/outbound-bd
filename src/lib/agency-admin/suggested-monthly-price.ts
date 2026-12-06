import type { ClientPlan } from "@/lib/agency-admin/clients-validation";
import type { ManagedPlan, ManagedPlanId } from "@/lib/pricing-catalog";

/** Suggested monthly price per client plan, in integer cents. A plan with no numeric catalog price has no entry. */
export type SuggestedMonthlyCents = Partial<Record<ClientPlan, number>>;

/** `LAUNCH`/`GROWTH`/`SCALE` map onto the published catalog plans. `CUSTOM` has no catalog counterpart. */
const CATALOG_PLAN_ID_BY_CLIENT_PLAN: Partial<Record<ClientPlan, ManagedPlanId>> = {
  LAUNCH: "launch",
  GROWTH: "growth",
  SCALE: "scale",
};

/**
 * The "Add client" form's default monthly amount per plan. Pages pass the
 * live catalog, `resolvePricing(await getSiteContent("pricing")).managedPlans`,
 * so the suggestion follows prices edited in `/admin/content/pricing` and
 * falls back to the `pricing-catalog.ts` defaults like every public page.
 */
export function suggestedMonthlyCentsByPlan(managedPlans: readonly ManagedPlan[]): SuggestedMonthlyCents {
  const suggested: SuggestedMonthlyCents = {};
  for (const [clientPlan, catalogId] of Object.entries(CATALOG_PLAN_ID_BY_CLIENT_PLAN)) {
    const cents = managedPlans.find((plan) => plan.id === catalogId)?.monthlyPriceCents;
    if (typeof cents === "number") suggested[clientPlan as ClientPlan] = cents;
  }
  return suggested;
}
