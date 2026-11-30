import Image from "next/image";
import Link from "next/link";
import type { ComponentType, SVGProps } from "react";

import founderPortrait from "@/assets/founder/abdullah-al-masum-portrait.webp";
import { ButtonLink } from "@/components/public/button";
import { Container } from "@/components/public/container";
import { founderStats } from "@/components/public/founder-stats";
import { HOME_HERO_CHIPS, HOME_HERO_SECONDARY_CTA } from "@/components/public/home-copy";
import { CircleCheckIcon, InboxIcon, UsersIcon } from "@/components/public/icons";
import {
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
} from "@/components/public/site-config";
import { UpworkProofLink } from "@/components/public/upwork-proof-link";

type IconComponent = ComponentType<SVGProps<SVGSVGElement> & { width?: number; height?: number }>;

const CHIP_ICONS: readonly IconComponent[] = [InboxIcon, UsersIcon, CircleCheckIcon];

// From lg up the chips float over the portrait's edges. Below lg they sit in
// normal flow, overlapping the photo's bottom edge, so nothing ever pokes
// out past the viewport on a phone.
const CHIP_POSITIONS = [
  "lg:absolute lg:-left-12 lg:top-[12%]",
  "lg:absolute lg:-right-6 lg:top-[44%]",
  "lg:absolute lg:-left-8 lg:bottom-[9%]",
] as const;

/** Splits "22,000+" into "22,000" and "+", so the plus can carry the accent color. */
function splitStat(value: string): { number: string; plus: boolean } {
  return value.endsWith("+")
    ? { number: value.slice(0, -1), plus: true }
    : { number: value, plus: false };
}

/**
 * Ported structurally from masumdev.com's own Hero (warm radial wash,
 * copy/portrait grid, trust strip below), redesigned for a higher-contrast
 * homepage: bigger headline, result chips on the portrait, big stat row.
 * Every chip and stat comes from home-copy.ts / founder-stats.ts.
 */
export function HeroSection() {
  return (
    <section className="relative overflow-x-clip">
      <div
        aria-hidden="true"
        className="hero-wash pointer-events-none absolute inset-0 -z-10"
      />

      <Container className="pt-12 pb-16 md:pt-16 md:pb-20 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.25fr_0.75fr] lg:gap-16">
          <div>
            <p className="text-ink flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
              <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
              B2B Cold Email &amp; Lead Generation
            </p>

            <h1 className="type-hero text-ink mt-6 text-balance">
              Predictable, qualified conversations
              <span className="font-heading text-action block font-normal italic">
                without the guesswork of cold email.
              </span>
            </h1>

            <p className="text-ink-muted mt-7 max-w-xl text-lg leading-relaxed">
              Outbound BD plans, writes, and runs cold email programs for B2B
              teams who need a reliable stream of sales conversations, not a
              list of unopened sends. Strategy, infrastructure, and copy,
              managed end to end by a senior operator.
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
              <ButtonLink href={HOME_HERO_SECONDARY_CTA.href} tone="outline" size="lg">
                {HOME_HERO_SECONDARY_CTA.label}
              </ButtonLink>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="border-hairline bg-surface relative aspect-[4/5] overflow-hidden rounded-[2rem] border shadow-[0_30px_60px_-30px_rgb(26_24_21/0.35)]">
              <Image
                src={founderPortrait}
                alt="Abdullah Al Masum, founder of Outbound BD"
                unoptimized
                // The portrait is the LCP element. Next 16 deprecated `priority`
                // (it was loading at Low priority); the docs recommend these.
                loading="eager"
                fetchPriority="high"
                sizes="(min-width: 1024px) 40vw, (min-width: 640px) 28rem, 100vw"
                className="size-full object-cover object-[center_20%]"
              />
            </div>

            <ul
              aria-label="Selected campaign results"
              className="relative z-10 -mt-16 flex flex-col items-center gap-2.5 px-4 lg:static lg:m-0 lg:block lg:p-0"
            >
              {HOME_HERO_CHIPS.map((chip, index) => {
                const Icon = CHIP_ICONS[index] ?? CircleCheckIcon;
                return (
                  <li key={chip.label} className={CHIP_POSITIONS[index]}>
                    <div className="border-hairline bg-surface flex w-max items-center gap-3 rounded-2xl border py-3 pr-5 pl-3 shadow-[0_14px_32px_-14px_rgb(26_24_21/0.4)]">
                      <span
                        aria-hidden="true"
                        className="bg-action/10 text-action grid size-10 shrink-0 place-items-center rounded-xl"
                      >
                        <Icon width={20} height={20} />
                      </span>
                      <p className="leading-none">
                        <span className="font-heading stat-num text-ink block text-xl font-bold tracking-tight">
                          {chip.value}
                        </span>
                        <span className="text-ink-muted mt-1 block text-xs font-medium">
                          {chip.label}
                        </span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <dl
          className="border-hairline mt-14 grid grid-cols-3 gap-x-4 border-t pt-10 sm:gap-x-6 md:mt-20 md:gap-x-10"
          data-reveal
        >
          {founderStats.map((stat) => {
            const { number, plus } = splitStat(stat.value);
            return (
              // dt (label) first for correct dl semantics; flex-col-reverse
              // shows the big number above it.
              <div key={stat.label} className="flex flex-col-reverse justify-end">
                <dt className="text-ink-muted mt-2 text-sm md:text-base">{stat.label}</dt>
                {/* 1.625rem on phones so "22,000+" fits a third of a 390px screen. */}
                <dd className="font-heading stat-num text-ink text-[1.625rem] leading-none font-bold tracking-tight sm:text-5xl md:text-6xl">
                  {number}
                  {plus ? <span className="text-action">+</span> : null}
                </dd>
              </div>
            );
          })}
        </dl>

        <div className="mt-6">
          <UpworkProofLink />
        </div>

        <p className="text-ink-muted mt-5 text-sm">
          Run personally by the founder, Abdullah Al Masum.{" "}
          <Link
            href="/about/founder"
            className="text-ink decoration-action hover:text-action focus-visible:outline-action rounded-sm font-medium underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            More about the founder
          </Link>
          .
        </p>
      </Container>
    </section>
  );
}
