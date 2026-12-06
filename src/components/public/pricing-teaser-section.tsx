import { ButtonLink } from "@/components/public/button";
import { HOME_PRICING } from "@/components/public/home-copy";
import { SectionHeading } from "@/components/public/section-heading";
import { Section } from "@/components/public/section";
import { getStartingMonthlyPriceLabel, PLAN_TOOLS_INCLUDED_NOTE, type ManagedPlan } from "@/lib/pricing-catalog";

/**
 * Homepage pricing overview: one starting price, read from the catalog, and
 * a route to the full plan cards on /pricing. Guidance, not a purchase flow.
 * `plans`: the live managed plans the page read from the pricing content block.
 */
export function PricingTeaserSection({ plans }: { plans: readonly ManagedPlan[] }) {
  return (
    <Section id="pricing" tone="canvas" labelledBy="pricing-heading" compact>
      <div id="pricing-heading">
        <SectionHeading eyebrow={HOME_PRICING.eyebrow} title={HOME_PRICING.heading} size="lg" />
      </div>

      <div className="mx-auto mt-6 max-w-2xl text-center" data-reveal>
        <p className="text-ink text-lg leading-relaxed md:text-xl" data-testid="home-pricing-starting">
          {HOME_PRICING.startingLine(getStartingMonthlyPriceLabel(plans))}
        </p>
        <p className="text-ink-muted mt-3 text-sm leading-relaxed">{PLAN_TOOLS_INCLUDED_NOTE}</p>
        <div className="mt-8">
          <ButtonLink href={HOME_PRICING.ctaHref} tone="outline" size="lg">
            {HOME_PRICING.ctaLabel}
          </ButtonLink>
        </div>
      </div>
    </Section>
  );
}
