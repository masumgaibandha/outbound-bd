import Image from "next/image";

import founderHero from "../../../public/images/founder/founder-hero.png";
import { ButtonLink } from "@/components/public/button";
import { Container } from "@/components/public/container";
import {
  HOME_HERO,
  HOME_HERO_METRICS,
  HOME_HERO_SECONDARY_CTA,
} from "@/components/public/home-copy";
import { MarketplaceProofLinks } from "@/components/public/marketplace-links";
import { ScrollToSectionLink } from "@/components/public/scroll-to-section-link";
import {
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
} from "@/components/public/site-config";

// Thin dividers between the metrics: a 2x2 grid on phones, one row from lg.
const METRIC_DIVIDERS = [
  "",
  "border-l",
  "border-t lg:border-t-0 lg:border-l",
  "border-l border-t lg:border-t-0",
] as const;

/**
 * Calm homepage hero: one message, one photo, one action. Plain canvas
 * background, solid Ink headline, the founder photo with nothing on top of
 * it, then a single metrics strip. All copy and numbers live in
 * home-copy.ts / founder-stats.ts.
 */
export function HeroSection() {
  return (
    <section className="relative">
      <Container className="pt-12 pb-14 md:pt-16 md:pb-16 lg:pt-14">
        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
          <div>
            <p className="text-ink-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
              <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
              {HOME_HERO.eyebrow}
            </p>

            <h1 className="type-hero text-ink mt-6 text-balance">{HOME_HERO.heading}</h1>

            <p className="text-ink-muted mt-6 max-w-[37rem] text-lg leading-relaxed">
              {HOME_HERO.subtext}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <ButtonLink
                href={STRATEGY_CALL_HREF}
                tone="action"
                size="lg"
                {...STRATEGY_CALL_LINK_PROPS}
              >
                {STRATEGY_CALL_LABEL}
              </ButtonLink>
              <ScrollToSectionLink targetId={HOME_HERO_SECONDARY_CTA.targetId}>
                {HOME_HERO_SECONDARY_CTA.label}
              </ScrollToSectionLink>
            </div>

            <p className="text-ink-muted mt-6 text-sm">{HOME_HERO.trustLine}</p>
          </div>

          {/* 17rem on phones keeps the photo smaller than the headline in the
              first viewport, so the headline (not the photo) stays the mobile
              LCP element; an image LCP there costs ~2s in Lighthouse. */}
          <figure className="mx-auto w-full max-w-[17rem] sm:max-w-md lg:max-w-[30rem]">
            <div className="relative">
              {/* Thin terracotta offset border, behind the frame only. */}
              <div
                aria-hidden="true"
                className="border-action/45 absolute inset-0 translate-x-3 translate-y-3 rounded-[1.75rem] border md:translate-x-4 md:translate-y-4"
              />
              <div className="border-hairline bg-surface relative overflow-hidden rounded-[1.75rem] border shadow-[0_24px_48px_-28px_rgb(26_24_21/0.35)]">
                <Image
                  src={founderHero}
                  alt="Abdullah Al Masum, founder of Outbound BD"
                  // The LCP element on desktop. Next 16 replaced `priority`
                  // with `preload`.
                  preload
                  sizes="(min-width: 1024px) 30rem, (min-width: 640px) 28rem, 17rem"
                  className="block h-auto w-full"
                />
              </div>
            </div>
            <figcaption className="text-ink-muted mt-6 text-sm md:mt-7">
              {HOME_HERO.photoCaption}
            </figcaption>
          </figure>
        </div>

        <dl className="border-hairline mt-14 grid grid-cols-2 border-y md:mt-16 lg:grid-cols-4">
          {HOME_HERO_METRICS.map((metric, index) => (
            // dt (label) first for correct dl semantics; flex-col-reverse
            // shows the big number above it.
            <div
              key={metric.label}
              className={`border-hairline flex flex-col-reverse justify-end px-4 py-6 sm:px-6 md:py-8 lg:px-8 ${METRIC_DIVIDERS[index] ?? ""}`}
            >
              <dt className="text-ink-muted mt-2 text-sm">{metric.label}</dt>
              <dd className="font-heading stat-num text-ink text-3xl leading-none font-bold tracking-tight sm:text-4xl lg:text-5xl">
                {metric.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-5">
          <MarketplaceProofLinks />
        </div>
      </Container>
    </section>
  );
}
