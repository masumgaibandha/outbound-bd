import { ArrowRightIcon, CheckIcon } from "@/components/public/icons";
import { ButtonLink } from "@/components/public/button";
import { STRATEGY_CALL_HREF, STRATEGY_CALL_LINK_PROPS } from "@/components/public/site-config";
import { formatPriceCents, type ManagedPlan } from "@/lib/pricing-catalog";

export const FEATURED_PLAN_ID = "growth";

// Deliberate exception to STRATEGY_CALL_LABEL: the plan cards use the
// shorter "Book a call" (user's explicit decision, same as /agencies). The
// destination still comes from STRATEGY_CALL_HREF, never a hardcoded URL.
const PLAN_CTA_LABEL = "Book a call";

/**
 * One managed plan. The featured plan (Growth) is the dark Ink card: from lg
 * it grows upward (`lg:-mt-6`, plus 1.5rem on its height so its bottom stays
 * level) and adds the same amount of top padding, so
 * it stands taller while its content, divider and button stay level with the
 * other two cards. The "Recommended" badge sits on its top edge.
 */
export function PricingPlanCard({ plan }: { plan: ManagedPlan }) {
  const featured = plan.id === FEATURED_PLAN_ID;
  const muted = featured ? "text-on-dark-muted" : "text-ink-muted";

  return (
    <div
      className={`card-interactive relative flex h-full w-full flex-col rounded-2xl border p-8 md:p-9 ${
        featured
          ? "border-ink bg-ink text-on-dark shadow-[0_32px_64px_-32px_rgb(26_24_21/0.65)] lg:-mt-6 lg:h-[calc(100%+1.5rem)] lg:pt-[3.75rem]"
          : "border-hairline bg-surface shadow-[0_18px_40px_-30px_rgb(26_24_21/0.35)]"
      }`}
    >
      {featured ? (
        <span className="bg-action text-on-dark absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-4 py-1.5 text-xs font-semibold tracking-[0.12em] whitespace-nowrap uppercase shadow-sm">
          Recommended
        </span>
      ) : null}

      <h3 className={`font-heading text-2xl font-bold tracking-tight ${featured ? "text-on-dark" : "text-ink"}`}>
        {plan.name}
      </h3>

      <div className="mt-6 flex items-baseline gap-1.5">
        <span
          className={`font-heading stat-num leading-none font-bold tracking-tight ${
            plan.monthlyPriceCents === null ? "text-4xl" : "text-5xl md:text-6xl"
          } ${featured ? "text-on-dark" : "text-ink"}`}
        >
          {plan.monthlyPriceCents === null ? "Contact for price" : formatPriceCents(plan.monthlyPriceCents)}
        </span>
        {plan.monthlyPriceCents === null ? null : <span className={`${muted} text-sm`}>/month</span>}
      </div>
      <p className={`${muted} mt-2.5 text-sm`}>
        {plan.monthlyPriceCents === null
          ? "Custom setup, scoped on a call"
          : `+ ${formatPriceCents(plan.setupPriceCents)} one-time setup`}
      </p>

      {/* Same min-height on every card from lg up, so the divider below the
          tagline lines up across the row (taglines wrap to 1-3 lines). */}
      <p
        className={`mt-5 text-sm leading-relaxed lg:min-h-[3lh] xl:min-h-[2lh] ${
          featured ? "text-on-dark/90" : "text-ink-muted"
        }`}
      >
        {plan.tagline}
      </p>

      <div className={`mt-6 flex-1 border-t pt-6 ${featured ? "border-on-dark/15" : "border-hairline"}`}>
        {plan.featuresIntro ? (
          <p className={`mb-4 text-sm font-semibold ${featured ? "text-on-dark" : "text-ink"}`}>
            {plan.featuresIntro}
          </p>
        ) : null}
        <ul className="space-y-3.5">
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-start gap-3 text-sm leading-relaxed">
              <span
                aria-hidden="true"
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
                  featured ? "bg-action-dark/20 text-action-dark" : "bg-action/10 text-action"
                }`}
              >
                <CheckIcon width={12} height={12} strokeWidth={2.6} />
              </span>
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
        className="mt-9"
      >
        {PLAN_CTA_LABEL}
        <ArrowRightIcon width={16} height={16} aria-hidden="true" />
      </ButtonLink>
    </div>
  );
}
