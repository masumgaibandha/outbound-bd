import Link from "next/link";

import { HOME_RESULTS } from "@/components/public/home-copy";
import { HomeResultsGrid } from "@/components/public/home-results-grid";
import { SectionHeading } from "@/components/public/section-heading";
import { Section } from "@/components/public/section";

/**
 * Homepage Results band (dark Ink): a bento grid of result cards rebuilt in
 * code from the original screenshots, each with a link to open its source
 * screenshot in the shared evidence lightbox. One footnote replaces the
 * per-card caveats; the full captions and notes still show in the lightbox
 * and on /results.
 */
export function HomeResultsSection() {
  return (
    <Section id="results" tone="dark" labelledBy="results-heading" className="dot-grid">
      <div id="results-heading">
        <SectionHeading
          eyebrow={HOME_RESULTS.eyebrow}
          title={HOME_RESULTS.heading}
          tone="canvas"
          size="lg"
        />
      </div>
      <p className="text-on-dark-muted mx-auto mt-6 max-w-prose text-center text-base leading-relaxed text-pretty md:text-lg">
        {HOME_RESULTS.description}
      </p>

      <div className="mt-14">
        <HomeResultsGrid />
      </div>

      <div className="border-on-dark/10 mt-10 flex flex-col gap-4 border-t pt-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-on-dark-muted max-w-2xl text-sm leading-relaxed">
          {HOME_RESULTS.footnote}
        </p>
        <Link
          href={HOME_RESULTS.allResultsHref}
          className="text-on-dark decoration-action-dark hover:text-action-dark focus-visible:outline-action-dark shrink-0 rounded-sm text-sm font-semibold underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          {HOME_RESULTS.allResultsLabel} →
        </Link>
      </div>
    </Section>
  );
}
