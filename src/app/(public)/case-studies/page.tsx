import type { Metadata } from "next";

import { CASE_STUDIES } from "@/components/public/case-studies-data";
import { CaseStudyCard } from "@/components/public/case-study-card";
import { Container } from "@/components/public/container";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { Section } from "@/components/public/section";

export const metadata: Metadata = {
  title: "Case Studies",
  description:
    "Cold email and LinkedIn case studies from Abdullah Al Masum's client work: the problem, what was done, and the results from the original platform screenshots.",
  alternates: { canonical: "/case-studies" },
};

export default function CaseStudiesPage() {
  return (
    <>
      <section className="hero-wash border-hairline relative border-b">
        <Container className="max-w-3xl pt-16 pb-12 text-center sm:pt-20 sm:pb-16">
          <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            Case studies
          </p>
          <h1 className="font-heading text-ink type-section-lg mt-5 text-balance">
            Client campaigns, step by step
          </h1>
          <p className="text-ink-muted mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-pretty">
            What was broken, what I changed, and the results, shown with the
            original platform screenshots. Client names stay private.
          </p>
        </Container>
      </section>

      <Section tone="canvas" labelledBy="case-studies-list-heading">
        <h2 id="case-studies-list-heading" className="sr-only">
          All case studies
        </h2>
        <ul className="grid gap-8">
          {CASE_STUDIES.map((caseStudy) => (
            <li key={caseStudy.slug} data-reveal>
              <CaseStudyCard caseStudy={caseStudy} headingLevel="h3" />
            </li>
          ))}
        </ul>
      </Section>

      <FinalCtaSection
        heading="Want results like this for your business?"
        showSecondary={false}
        emphasis
      />
    </>
  );
}
