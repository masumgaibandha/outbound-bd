import Image from "next/image";

import founderHero from "../../../public/images/founder/founder-hero.png";
import { HERO_ID } from "@/components/agencies/agency-anchors";
import { AgencyBookACallButton } from "@/components/agencies/agency-book-a-call-button";
import { AgencyScrollToFormLink } from "@/components/agencies/agency-scroll-to-form-link";
import { Container } from "@/components/public/container";
import { CheckIcon } from "@/components/public/icons";
import {
  type FounderStatsContent,
  combinedProjectsLabel,
  upworkJobSuccessLabel,
  upworkStatusLabel,
  yearsOfExperienceLabel,
} from "@/lib/site-content/founder-stats";

export interface AgencyHeroCopy {
  eyebrow: string;
  headline: string;
  subtext: string;
  points: readonly string[];
}

const AGENCIES_HERO_COPY: AgencyHeroCopy = {
  eyebrow: "White-label cold email for agencies",
  headline: "Sell cold email to your clients. I'll run it under your brand.",
  subtext:
    "Your clients already ask for more leads. I handle the domains, inboxes, lead lists, copy and campaigns. You keep the client and the margin.",
  points: [
    "Month-to-month, no long contract",
    "Your brand on every report",
    "Live in about 3 weeks",
  ],
};

/**
 * Copy is fixed, exact wording from the round's own instructions, so do not
 * reword it here. Numbers in the trust line come from the founder-stats
 * block (`stats`, read by the page; TS default in founder-stats.ts),
 * never restated as a literal here (see that file's own "single source of
 * truth" doc comment). Portrait pattern mirrors the homepage `HeroSection`.
 * Other landing pages (e.g. /cold-email) pass their own `copy`; the
 * layout, buttons and trust line stay shared. `compact` tightens the
 * vertical rhythm so a longer points list still fits a laptop viewport; it
 * is off by default, so /agencies is unchanged.
 */
export function AgencyHeroSection({
  stats,
  copy = AGENCIES_HERO_COPY,
  compact = false,
}: {
  stats: FounderStatsContent;
  copy?: AgencyHeroCopy;
  compact?: boolean;
}) {
  const projects = combinedProjectsLabel(stats);
  const hours = stats.upworkHours;
  const years = yearsOfExperienceLabel(stats);

  return (
    <section id={HERO_ID} className="relative">
      <div
        aria-hidden="true"
        className="hero-wash pointer-events-none absolute inset-0 -z-10"
      />

      <Container
        className={
          compact
            ? "pt-10 pb-16 md:pt-12 md:pb-20 lg:pt-8 lg:pb-16"
            : "pt-12 pb-16 md:pt-16 md:pb-20 lg:pt-20 lg:pb-24"
        }
      >
        <div
          className={`grid items-center gap-12 lg:gap-14 ${
            compact ? "lg:grid-cols-[1.3fr_0.7fr]" : "lg:grid-cols-[1.1fr_0.9fr]"
          }`}
        >
          <div>
            <p className="text-ink-muted text-xs font-semibold tracking-[0.18em] uppercase">
              {copy.eyebrow}
            </p>

            <h1
              className={`type-display text-ink text-balance ${
                compact ? "mt-4 [--type-display:clamp(2.5rem,4vw,3.75rem)]" : "mt-5"
              }`}
            >
              {copy.headline}
            </h1>

            <p className={`text-ink-muted max-w-prose ${compact ? "mt-4" : "mt-6"} text-base leading-relaxed lg:text-[1.0625rem]`}>
              {copy.subtext}
            </p>

            <ul className={compact ? "mt-5 space-y-2" : "mt-7 space-y-2.5"}>
              {copy.points.map((point) => (
                <li key={point} className="text-ink flex items-center gap-2.5 text-sm font-medium md:text-base">
                  <CheckIcon width={18} height={18} aria-hidden="true" className="text-action shrink-0" />
                  {point}
                </li>
              ))}
            </ul>

            <div className={`flex flex-wrap items-center gap-3 ${compact ? "mt-6" : "mt-9"}`}>
              <AgencyScrollToFormLink>Get the details</AgencyScrollToFormLink>
              <AgencyBookACallButton />
            </div>

            <p className="text-ink-muted mt-6 text-sm">
              {projects} projects completed · {upworkStatusLabel(stats)} · {upworkJobSuccessLabel(stats)} · {hours} Upwork hours ·{" "}
              {years} years
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="border-hairline bg-surface relative aspect-[4/5] overflow-hidden rounded-[2rem] border">
              <Image
                src={founderHero}
                alt="Abdullah Al Masum, founder of Outbound BD"
                // Next 16 replaced the deprecated `priority` with `preload`.
                preload
                sizes="(min-width: 1024px) 40vw, (min-width: 640px) 28rem, 100vw"
                className="size-full object-cover object-[center_20%]"
              />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
