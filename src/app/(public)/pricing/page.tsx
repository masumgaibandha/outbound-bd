import type { Metadata } from "next";

import { ComparePlansTable } from "@/components/public/compare-plans-table";
import { Container } from "@/components/public/container";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { InfrastructurePricingSection } from "@/components/public/infrastructure-pricing-section";
import { OneTimeOfferSection } from "@/components/public/one-time-offer-section";
import { PricingPlanCard } from "@/components/public/pricing-plan-card";
import { SectionHeading } from "@/components/public/section-heading";
import { Section } from "@/components/public/section";
import { CheckIcon } from "@/components/public/icons";
import {
  MANAGED_OUTREACH_INCLUSIONS,
  ONE_TIME_CATEGORIES,
  getOneTimeOffersByCategory,
  getStartingMonthlyPriceLabel,
} from "@/lib/pricing-catalog";
import { getPublicInfrastructure } from "@/lib/infrastructure/get-public-infrastructure";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { resolvePricing } from "@/lib/site-content/pricing";

export async function generateMetadata(): Promise<Metadata> {
  const { managedPlans } = resolvePricing(await getSiteContent("pricing"));
  return {
    title: "Pricing",
    description: `Outbound BD pricing: fully managed outbound programs from ${getStartingMonthlyPriceLabel(managedPlans)} a month, with domains, inboxes and sending tools included, plus one-time deliverability and infrastructure setup services.`,
    alternates: { canonical: "/pricing" },
  };
}

export default async function PricingPage() {
  const [pricing, { infrastructure, workspaceAvailable }] = await Promise.all([
    getSiteContent("pricing"),
    getPublicInfrastructure(),
  ]);
  const { managedPlans, oneTimeOffers, planNotes, terms } = resolvePricing(pricing);

  return (
    <>
      {/* Compact on purpose: the top of the plan cards must be visible on a
          1440x900 screen without scrolling. */}
      <section className="hero-wash relative border-b border-hairline" aria-labelledby="pricing-heading">
        <Container className="max-w-3xl pt-10 pb-8 text-center sm:pt-12 sm:pb-10">
          <p className="text-ink-muted text-xs font-semibold tracking-[0.18em] uppercase">
            Pricing
          </p>
          <h1 id="pricing-heading" className="font-heading text-ink type-section mt-3 text-balance">
            Simple pricing. Every tool included.
          </h1>
          <p className="text-ink-muted mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-pretty">
            Fully managed outbound programs. Bigger plans add LinkedIn, more
            volume and more support.
          </p>
        </Container>
      </section>

      <Section
        tone="canvas"
        labelledBy="managed-plans-heading"
        paddingClassName="pt-8 md:pt-10 pb-20 md:pb-28"
      >
        <h2 id="managed-plans-heading" className="sr-only">
          Managed plans
        </h2>

        {/* Top padding from lg leaves room for the taller Growth card, which
            grows upward by the same amount (see pricing-plan-card.tsx). */}
        <ul className="grid items-stretch gap-6 lg:grid-cols-3 lg:gap-5 lg:pt-6">
          {managedPlans.map((plan) => (
            <li key={plan.id} className="flex h-full">
              <PricingPlanCard plan={plan} />
            </li>
          ))}
        </ul>

        <div className="mx-auto mt-8 max-w-2xl space-y-2 text-center" data-testid="pricing-plan-notes">
          {planNotes.map((note) => (
            <p key={note} className="text-ink text-sm leading-relaxed">
              {note}
            </p>
          ))}
        </div>

        <div className="mt-14">
          <ComparePlansTable plans={managedPlans} />
        </div>

        <div className="border-hairline bg-surface mt-8 border p-5 text-left">
          <h3 className="text-ink text-xs font-semibold tracking-[0.16em] uppercase">
            Terms
          </h3>
          <ul className="mt-4 space-y-2.5">
            {terms.map((term) => (
              <li key={term} className="text-ink flex items-start gap-2.5 text-sm">
                <CheckIcon width={16} height={16} className="text-action mt-0.5 shrink-0" />
                {term}
              </li>
            ))}
          </ul>
          <p className="text-ink-muted mt-4 text-sm leading-relaxed">
            We run every program to a high standard, but reply and meeting
            volume depends on your market and offer, so results are never
            guaranteed.
          </p>
        </div>

        <div className="border-hairline mt-14 border-t pt-10">
          <h3 className="text-ink text-xs font-semibold tracking-[0.16em] uppercase">
            Included in every plan
          </h3>
          <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
            {MANAGED_OUTREACH_INCLUSIONS.map((item) => (
              <li key={item} className="text-ink-muted flex items-start gap-2.5 text-sm">
                <CheckIcon width={16} height={16} className="text-action mt-0.5 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section tone="canvasAlt" labelledBy="one-time-services-heading">
        <SectionHeading
          eyebrow="One-time services"
          title="Need just one piece done?"
          description="No ongoing commitment, pay once for a specific deliverable."
        />

        <div className="mt-14 grid grid-cols-1 gap-12 lg:grid-cols-2">
          {ONE_TIME_CATEGORIES.map((category) => (
            <OneTimeOfferSection
              key={category.id}
              label={category.label}
              offers={getOneTimeOffersByCategory(category.id, oneTimeOffers)}
            />
          ))}
        </div>
      </Section>

      <InfrastructurePricingSection infrastructure={infrastructure} workspaceAvailable={workspaceAvailable} />

      <FinalCtaSection
        heading="Not sure which option fits?"
        description="Tell us about your goals and budget, and we'll recommend the right plan or one-time service."
        secondaryHref="/faq"
        secondaryLabel="Read the FAQ"
      />
    </>
  );
}
