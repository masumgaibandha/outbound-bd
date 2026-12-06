import type { Metadata } from "next";

import { ButtonLink } from "@/components/public/button";
import { CASE_STUDIES } from "@/components/public/case-studies-data";
import { CaseStudyCard } from "@/components/public/case-study-card";
import { Container } from "@/components/public/container";
import { DarkTestimonialCard } from "@/components/public/dark-testimonial-card";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { HOME_TESTIMONIALS } from "@/components/public/home-copy";
import { InboxPlacementCard, StatsResultCard, WarmupCard } from "@/components/public/result-cards";
import { evidenceById, RESULT_CARDS, RESULTS_FOOTNOTE } from "@/components/public/result-cards-data";
import { ResultsLightboxProvider } from "@/components/public/results-lightbox";
import { DarkBandDivider, Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { visibleTestimonials } from "@/lib/site-content/testimonials";

export const metadata: Metadata = {
  title: "Results",
  description:
    "Real evidence from Abdullah Al Masum's independent client work: campaign performance, inbox placement, sender infrastructure, and verified client feedback.",
  alternates: { canonical: "/results" },
};

const { inboxPlacement, warmup, campaignScale, campaignSteady, smallerCampaign } = RESULT_CARDS;

/** One designed card per evidence item; lightbox order matches the card order. */
const EVIDENCE_ITEMS = [inboxPlacement, warmup, campaignScale, campaignSteady, smallerCampaign].map((card) =>
  evidenceById(card.evidenceId),
);

export default async function ResultsPage() {
  const testimonials = visibleTestimonials(await getSiteContent("testimonials"));

  return (
    <>
      {/* Plain canvas, like the homepage hero. */}
      <section>
        <Container className="max-w-3xl pt-16 pb-16 text-center sm:pt-20 sm:pb-20">
          <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            Results
          </p>
          <h1 className="font-heading text-ink type-hero mt-6 text-balance">Real results from real campaigns</h1>
          <p className="text-ink-muted mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty">
            Numbers rebuilt from the original platform screenshots. Client names stay private.
          </p>
        </Container>
      </section>

      <Section id="case-studies" tone="canvasAlt" labelledBy="case-studies-heading">
        <div id="case-studies-heading">
          <SectionHeading eyebrow="Case study" title="A full client campaign, step by step" />
        </div>
        <ul className="mt-14 grid gap-8">
          {CASE_STUDIES.map((caseStudy) => (
            <li key={caseStudy.slug} data-reveal>
              <CaseStudyCard caseStudy={caseStudy} headingLevel="h3" />
            </li>
          ))}
        </ul>
      </Section>

      <Section id="evidence" tone="dark" labelledBy="evidence-heading" className="dot-grid">
        <div id="evidence-heading">
          <SectionHeading
            eyebrow="Campaign evidence"
            title="More campaign results"
            description="Each card is rebuilt from the original platform screenshot."
            tone="canvas"
            size="lg"
          />
        </div>

        <ResultsLightboxProvider items={EVIDENCE_ITEMS}>
          {/* Bento like the homepage: a wide card plus one, then three. */}
          <ul className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <li className="md:col-span-2" data-reveal>
              <InboxPlacementCard wide />
            </li>
            <li data-reveal>
              <WarmupCard />
            </li>
            <li data-reveal>
              <StatsResultCard {...campaignScale} />
            </li>
            <li data-reveal>
              <StatsResultCard {...campaignSteady} layout="compact" />
            </li>
            <li data-reveal>
              <StatsResultCard {...smallerCampaign} />
            </li>
          </ul>
        </ResultsLightboxProvider>

        <p className="border-on-dark/10 text-on-dark-muted mt-10 border-t pt-8 text-sm leading-relaxed">
          {RESULTS_FOOTNOTE}
        </p>
      </Section>

      <DarkBandDivider />

      <Section id="testimonials" tone="dark" labelledBy="testimonials-heading" className="dot-grid">
        <div id="testimonials-heading">
          <SectionHeading eyebrow={HOME_TESTIMONIALS.eyebrow} title={HOME_TESTIMONIALS.heading} tone="canvas" size="lg" />
        </div>
        <p className="text-on-dark-muted mx-auto mt-6 max-w-prose text-center text-base leading-relaxed text-pretty md:text-lg">
          {HOME_TESTIMONIALS.subtext}
        </p>
        <ul className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((testimonial) => (
            <li key={testimonial.id} data-reveal>
              <DarkTestimonialCard testimonial={testimonial} />
            </li>
          ))}
        </ul>
      </Section>

      <Section id="feature-your-results" tone="canvas" compact labelledBy="feature-your-results-heading">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <h2 id="feature-your-results-heading" className="font-heading text-ink type-section text-balance">
            Have a campaign we ran together?
          </h2>
          <p className="text-ink-muted mt-4 text-base leading-relaxed text-pretty md:text-lg">
            If you&apos;re a client and would like your results featured here, we&apos;ll send the exact figures
            for your review before anything is published.
          </p>
          <ButtonLink href="/contact" tone="action" size="lg" className="mt-8">
            Get in touch
          </ButtonLink>
        </div>
      </Section>

      <FinalCtaSection heading="Want to be the next result on this page?" showSecondary={false} emphasis />
    </>
  );
}
