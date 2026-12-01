import Link from "next/link";

import { CAMPAIGN_RESULTS_EVIDENCE } from "@/components/public/case-studies-data";
import { HOME_RESULTS } from "@/components/public/home-copy";
import { ArrowRightIcon } from "@/components/public/icons";
import {
  InboxPlacementCard,
  ResultCardTag,
  StatsResultCard,
  WarmupCard,
} from "@/components/public/result-cards";
import { evidenceById, RESULT_CARDS } from "@/components/public/result-cards-data";
import { ResultsLightboxProvider, ScreenshotButton } from "@/components/public/results-lightbox";

// Server component: the cards render to static HTML. Only the screenshot
// buttons and the (lazy-loaded) lightbox in results-lightbox.tsx hydrate.

/** Lightbox order matches the card order in the grid, so prev/next follows it. */
const LIGHTBOX_ITEMS = [
  CAMPAIGN_RESULTS_EVIDENCE,
  evidenceById(RESULT_CARDS.inboxPlacement.evidenceId),
  evidenceById(RESULT_CARDS.warmup.evidenceId),
  evidenceById(RESULT_CARDS.campaignScale.evidenceId),
  evidenceById(RESULT_CARDS.campaignSteady.evidenceId),
];

export function HomeResultsGrid() {
  const { featured } = HOME_RESULTS;
  const { campaignScale, campaignSteady } = RESULT_CARDS;

  return (
    <ResultsLightboxProvider items={LIGHTBOX_ITEMS}>
      <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* Featured case study */}
        <li className="md:col-span-2" data-reveal>
          <article className="bg-action text-on-dark flex h-full flex-col rounded-2xl p-7 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)] md:p-10">
            <ResultCardTag className="text-on-dark/85">{featured.tag}</ResultCardTag>
            <p className="mt-6 flex flex-wrap items-end gap-x-5 gap-y-2">
              <span className="font-heading stat-num text-8xl leading-[0.85] font-bold tracking-tight md:text-9xl">
                {featured.value}
              </span>
              <span className="font-heading stat-num pb-2 text-2xl leading-tight font-bold md:text-3xl">
                {featured.label}
              </span>
            </p>
            <p className="text-on-dark/90 mt-5 max-w-lg text-base leading-relaxed md:text-lg">
              {featured.summary}
            </p>
            <dl className="mt-auto grid grid-cols-3 gap-3 pt-8">
              {featured.stats.map((stat) => (
                <div key={stat.label} className="bg-ink/25 flex flex-col-reverse rounded-xl p-4">
                  <dt className="text-on-dark/85 mt-1 text-xs font-medium sm:text-sm">{stat.label}</dt>
                  <dd className="font-heading stat-num text-2xl leading-none font-bold md:text-3xl">{stat.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href={featured.caseStudyHref}
                className="bg-canvas text-ink hover:bg-surface focus-visible:outline-on-dark inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {featured.caseStudyLabel}
                <ArrowRightIcon width={16} height={16} aria-hidden="true" />
              </Link>
              <ScreenshotButton
                evidenceId={CAMPAIGN_RESULTS_EVIDENCE.id}
                label={HOME_RESULTS.viewScreenshotLabel}
                className="text-on-dark hover:text-canvas"
              />
            </div>
          </article>
        </li>

        <li data-reveal>
          <InboxPlacementCard />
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
      </ul>
    </ResultsLightboxProvider>
  );
}
