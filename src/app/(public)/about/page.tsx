import type { Metadata } from "next";
import Link from "next/link";

import { AboutHero } from "@/components/public/about-hero";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { FounderTeaser } from "@/components/public/founder-teaser";
import { DarkBandDivider, Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { WhySection } from "@/components/public/why-section";
import { getSiteContent } from "@/lib/site-content/get-site-content";

export const metadata: Metadata = {
  title: "About",
  description:
    "Outbound BD is a founder-led B2B lead generation and cold email agency, built to combine targeting, infrastructure, messaging, deliverability, campaign execution, and reporting under one accountable service.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const stats = await getSiteContent("founder-stats");

  return (
    <>
      <AboutHero />

      <Section tone="canvas" labelledBy="what-we-do-heading">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div id="what-we-do-heading">
            <SectionHeading eyebrow="What we do" title="One program, not five vendors" align="left" />
          </div>
          <p className="text-ink-muted text-lg leading-relaxed text-pretty lg:pt-10" data-reveal>
            Outbound BD is a founder-led B2B lead generation and cold email
            agency. Targeting, sending infrastructure, copy, deliverability,
            campaign execution and reporting are run as one connected program,
            not split across separate vendors, freelancers or tools. When
            something needs fixing, there is one person to ask and one person
            who fixes it.
          </p>
          <p className="text-ink-muted lg:col-start-2" data-reveal>
            Have a question before booking a call?{" "}
            <Link
              href="/contact"
              className="text-action focus-visible:outline-action rounded-sm font-semibold underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Contact us
            </Link>{" "}
            and we&apos;ll reply within one business day.
          </p>
        </div>
      </Section>

      <WhySection />
      <FounderTeaser stats={stats} />
      <DarkBandDivider />
      <FinalCtaSection
        heading="Ready to talk about your outbound program?"
        secondaryHref="/contact"
        secondaryLabel="Request a Proposal"
        emphasis
      />
    </>
  );
}
