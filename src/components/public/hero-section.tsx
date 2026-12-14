import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";

import founderHero from "../../../public/images/founder/founder-hero.png";
import { ButtonLink } from "@/components/public/button";
import { Container } from "@/components/public/container";
import {
  HOME_HERO,
  HOME_HERO_SECONDARY_CTA,
  homeHeroMetrics,
  homeHeroTrustItems,
} from "@/components/public/home-copy";
import { ArrowRightIcon } from "@/components/public/icons";
import { MarketplaceProofLinks } from "@/components/public/marketplace-links";
import { ScrollToSectionLink } from "@/components/public/scroll-to-section-link";
import {
  DELIVERABILITY_CHECKER_HREF,
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
} from "@/components/public/site-config";
import { StatsStrip } from "@/components/public/stats-strip";
import type { FounderStatsContent } from "@/lib/site-content/founder-stats";

/**
 * Calm homepage hero: one message, one photo, one action. Plain canvas
 * background, solid Ink headline, the founder photo with nothing on top of
 * it, then a single metrics strip. All copy and numbers live in
 * home-copy.ts / the founder-stats block (`stats`, read by the page).
 */
export function HeroSection({ stats }: { stats: FounderStatsContent }) {
  const trustItems = homeHeroTrustItems(stats);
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

            <Link
              href={DELIVERABILITY_CHECKER_HREF}
              className="text-action focus-visible:outline-action mt-5 inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Free deliverability check
              <ArrowRightIcon width={15} height={15} aria-hidden="true" />
            </Link>

            {/* Each item stays on one line (Fiverr Level 2 Seller used to split);
                whole items wrap instead. The " ·" sticks to the item before it, so
                a wrapped row never starts with a dot. */}
            <p className="text-ink-muted mt-6 text-sm leading-relaxed" data-testid="hero-trust-line">
              {trustItems.map((item, index) => (
                <Fragment key={item}>
                  <span className="whitespace-nowrap">
                    {item}
                    {index < trustItems.length - 1 ? " ·" : null}
                  </span>
                  {index < trustItems.length - 1 ? " " : null}
                </Fragment>
              ))}
            </p>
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

        <StatsStrip stats={homeHeroMetrics(stats)} className="mt-14 md:mt-16" />

        <div className="mt-5">
          <MarketplaceProofLinks upworkHref={stats.upworkProfileUrl} fiverrHref={stats.fiverrProfileUrl} />
        </div>
      </Container>
    </section>
  );
}
