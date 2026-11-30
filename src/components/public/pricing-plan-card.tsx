import { ArrowRightIcon, CheckIcon } from "@/components/public/icons";
import { ButtonLink } from "@/components/public/button";
import { STRATEGY_CALL_HREF, STRATEGY_CALL_LINK_PROPS } from "@/components/public/site-config";
import { formatPriceCents, type ManagedPlan } from "@/lib/pricing-catalog";

const FEATURED_PLAN_ID = "growth";

// Deliberate exception to STRATEGY_CALL_LABEL: the plan cards use the
// shorter "Book a call" (user's explicit decision, same as /agencies). The
// destination still comes from STRATEGY_CALL_HREF, never a hardcoded URL.
const PLAN_CTA_LABEL = "Book a call";

export function PricingPlanCard({ plan }: { plan: ManagedPlan }) {
  const featured = plan.id === FEATURED_PLAN_ID;

  return (
    <div
      className={`flex h-full w-full flex-col border p-8 ${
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

      {/* Same min-height on every card from lg up, so the divider below the
          tagline lines up across the row (taglines wrap to 1-3 lines). */}
      <p
        className={`mt-4 text-sm leading-relaxed lg:min-h-[3lh] xl:min-h-[2lh] ${
          featured ? "text-on-dark/90" : "text-ink-muted"
        }`}
      >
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

      {/* The feature block above is flex-1, so this button sits at the card
          bottom and lines up across every card in the row. */}
      <ButtonLink
        href={STRATEGY_CALL_HREF}
        {...STRATEGY_CALL_LINK_PROPS}
        tone={featured ? "onDark" : "outline"}
        fullWidth
        className="mt-8"
      >
        {PLAN_CTA_LABEL}
        <ArrowRightIcon width={16} height={16} aria-hidden="true" />
      </ButtonLink>
    </div>
  );
}
