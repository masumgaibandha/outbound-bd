import type { Metadata } from "next";

import { Container } from "@/components/public/container";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { Section } from "@/components/public/section";
import { ServiceCard } from "@/components/public/service-card";
import { SERVICES } from "@/components/public/services-data";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Cold email outreach, lead generation, email infrastructure, email deliverability, and LinkedIn outreach, managed end to end for B2B revenue teams.",
  alternates: { canonical: "/services" },
};

/**
 * Bento: from lg the first two cards share a row, then three share the next.
 * Below lg it's a plain two-column grid.
 */
const CARD_SPANS = ["lg:col-span-3", "lg:col-span-3", "lg:col-span-2", "lg:col-span-2", "lg:col-span-2"];

export default function ServicesIndexPage() {
  return (
    <>
      {/* Compact hero on plain canvas, like /results. */}
      <section>
        <Container className="max-w-3xl pt-16 pb-10 text-center sm:pt-20 sm:pb-12">
          <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            Services
          </p>
          <h1 className="font-heading text-ink type-hero mt-6 text-balance">
            Everything outbound needs to work, run as one program
          </h1>
          <p className="text-ink-muted mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty">
            Targeting, infrastructure, copy, deliverability and LinkedIn, run together by one specialist, so
            nothing falls through the cracks.
          </p>
        </Container>
      </section>

      <Section tone="canvas" labelledBy="services-list-heading" paddingClassName="pt-6 pb-20 md:pt-8 md:pb-28">
        <h2 id="services-list-heading" className="sr-only">
          Our services
        </h2>
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-6">
          {SERVICES.map((service, index) => (
            <li
              key={service.slug}
              data-reveal
              className={`${CARD_SPANS[index] ?? "lg:col-span-2"} ${
                // Odd count: the last card spans both columns at md.
                index === SERVICES.length - 1 && SERVICES.length % 2 === 1 ? "md:col-span-2" : ""
              }`}
            >
              <ServiceCard service={service} number={index + 1} headingLevel="h3" />
            </li>
          ))}
        </ul>
      </Section>

      <FinalCtaSection
        heading="Not sure which service you need?"
        description="Tell us about your ICP and goals on a 30-minute call. We'll tell you honestly which channel fits."
        showSecondary={false}
        emphasis
      />
    </>
  );
}
