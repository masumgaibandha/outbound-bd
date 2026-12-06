import { FEATURED_PLAN_ID } from "@/components/public/pricing-plan-card";
import { formatPriceCents, PLAN_COMPARISON_ROWS, type ManagedPlan } from "@/lib/pricing-catalog";

/**
 * "Compare plans" table under the plan cards on /pricing. Every value comes
 * from PLAN_COMPARISON_ROWS in the pricing catalog (code-only); the column
 * headers' names and prices come from `plans`, the live catalog the page
 * read from the pricing content block.
 *
 * Below lg the table scrolls sideways inside its wrapper, with the row
 * labels pinned left. From lg the wrapper stops being a scroll container
 * (`lg:overflow-visible`), which is what lets the header row stick under the
 * site header (h-20) while the page scrolls.
 */
export function ComparePlansTable({ plans }: { plans: readonly ManagedPlan[] }) {
  return (
    <div data-reveal>
      <h3 id="compare-plans-heading" className="font-heading text-ink text-2xl font-bold tracking-tight md:text-3xl">
        Compare plans
      </h3>

      <div
        role="region"
        aria-labelledby="compare-plans-heading"
        tabIndex={0}
        className="border-hairline bg-surface focus-visible:outline-action mt-6 overflow-x-auto rounded-2xl border focus-visible:outline-2 focus-visible:outline-offset-4 lg:overflow-visible"
      >
        <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-left text-sm">
          <caption className="sr-only">Launch, Growth and Scale plans compared</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="bg-surface border-hairline sticky left-0 z-20 w-[26%] rounded-tl-2xl border-b px-5 py-4 lg:top-20"
              >
                <span className="sr-only">Feature</span>
              </th>
              {plans.map((plan, index) => {
                const featured = plan.id === FEATURED_PLAN_ID;
                return (
                  <th
                    key={plan.id}
                    scope="col"
                    className={`border-hairline z-10 border-b px-5 py-4 align-bottom lg:sticky lg:top-20 ${
                      featured ? "bg-canvas-alt" : "bg-surface"
                    } ${index === plans.length - 1 ? "rounded-tr-2xl" : ""}`}
                  >
                    {featured ? (
                      <span className="text-action block text-[0.6875rem] font-semibold tracking-[0.14em] uppercase">
                        Recommended
                      </span>
                    ) : null}
                    <span className="font-heading text-ink block text-lg font-bold tracking-tight">{plan.name}</span>
                    <span className="text-ink-muted block text-xs font-normal">
                      {plan.monthlyPriceCents === null
                        ? "Contact for price"
                        : `${formatPriceCents(plan.monthlyPriceCents)}/month`}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {PLAN_COMPARISON_ROWS.map((row, rowIndex) => {
              const last = rowIndex === PLAN_COMPARISON_ROWS.length - 1;
              const border = last ? "" : "border-b border-hairline";
              return (
                <tr key={row.label}>
                  <th
                    scope="row"
                    className={`bg-surface text-ink sticky left-0 z-10 px-5 py-4 align-top font-semibold ${border} ${
                      last ? "rounded-bl-2xl" : ""
                    }`}
                  >
                    {row.label}
                  </th>
                  {plans.map((plan) => {
                    const featured = plan.id === FEATURED_PLAN_ID;
                    return (
                      <td
                        key={plan.id}
                        className={`text-ink px-5 py-4 align-top leading-relaxed ${border} ${
                          featured ? "bg-canvas-alt/60" : ""
                        }`}
                      >
                        {row.values[plan.id]}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
