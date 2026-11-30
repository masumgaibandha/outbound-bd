import { ArrowRightIcon, CheckIcon } from "@/components/public/icons";
import { ButtonLink } from "@/components/public/button";
import {
  formatPriceCents,
  getCatalogContactHref,
  PLAN_BONUS,
  PLAN_TOOLS_INCLUDED_NOTE,
  type ManagedPlan,
} from "@/lib/pricing-catalog";

const FEATURED_PLAN_ID = "growth";

export function PricingPlanCard({ plan }: { plan: ManagedPlan }) {
  const featured = plan.id === FEATURED_PLAN_ID;

  return (
    <div
      className={`flex h-full flex-col border p-8 ${
        featured ? "border-ink bg-ink text-on-dark" : "border-hairline bg-surface"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <h3
          className={`font-heading text-2xl tracking-tight ${featured ? "text-on-dark" : "text-ink"}`}
        >
          {plan.name}
        </h3>
        {featured ? (
          <span className="bg-accent text-accent-ink shrink-0 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap">
            Recommended
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span
          className={`text-4xl font-semibold tracking-tight ${featured ? "text-on-dark" : "text-ink"}`}
        >
          {plan.monthlyPriceCents === null ? "Contact for price" : formatPriceCents(plan.monthlyPriceCents)}
        </span>
        {plan.monthlyPriceCents === null ? null : (
          <span className={featured ? "text-on-dark-muted text-sm" : "text-ink-muted text-sm"}>
            /month
          </span>
        )}
      </div>
      {plan.monthlyPriceCents === null ? (
        <p className={`mt-1 text-sm ${featured ? "text-on-dark-muted" : "text-ink-muted"}`}>
          Custom setup, scoped on a call
        </p>
      ) : (
        <p className={`mt-1 text-sm ${featured ? "text-on-dark-muted" : "text-ink-muted"}`}>
          + {formatPriceCents(plan.setupPriceCents)} one-time setup
        </p>
      )}

      <p className={`mt-4 text-sm leading-relaxed ${featured ? "text-on-dark/90" : "text-ink-muted"}`}>
        {plan.tagline}
      </p>

      <div
        className={`mt-6 flex-1 border-t pt-6 ${
          featured ? "border-on-dark/15" : "border-hairline"
        }`}
      >
        {plan.featuresIntro ? (
          <p className={`mb-3 text-sm font-semibold ${featured ? "text-on-dark" : "text-ink"}`}>
            {plan.featuresIntro}
          </p>
        ) : null}
        <ul className="space-y-3">
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5 text-sm">
              <CheckIcon
                width={16}
                height={16}
                className={`mt-0.5 shrink-0 ${featured ? "text-action-dark" : "text-action"}`}
              />
              <span className={featured ? "text-on-dark/90" : "text-ink"}>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div
        className={`mt-6 space-y-2 border-t pt-5 text-sm leading-relaxed ${
          featured ? "border-on-dark/15 text-on-dark/90" : "border-hairline text-ink-muted"
        }`}
      >
        <p>{PLAN_TOOLS_INCLUDED_NOTE}</p>
        <p>
          <span className={`font-semibold ${featured ? "text-on-dark" : "text-ink"}`}>Bonus:</span>{" "}
          {PLAN_BONUS}
        </p>
      </div>

      <ButtonLink
        href={getCatalogContactHref(plan)}
        tone={featured ? "onDark" : "outline"}
        fullWidth
        className="mt-8"
      >
        Request a Proposal
        <ArrowRightIcon width={16} height={16} aria-hidden="true" />
      </ButtonLink>
    </div>
  );
}
