import Image from "next/image";
import Link from "next/link";

import founderHero from "../../../public/images/founder/founder-hero.png";
import { ArrowRightIcon } from "@/components/public/icons";
import { Section } from "@/components/public/section";
import {
  type FounderStatsContent,
  combinedProjectsLabel,
  upworkJobSuccessLabel,
  yearsOfExperienceLabel,
} from "@/lib/site-content/founder-stats";

/** Every figure comes from the founder-stats block; years and the project total are calculated. */
function founderTeaserIntro(stats: FounderStatsContent): string {
  const upwork = stats.upworkTopRated
    ? `Top Rated on Upwork with ${upworkJobSuccessLabel(stats)}`
    : `${upworkJobSuccessLabel(stats)} on Upwork`;
  return `${yearsOfExperienceLabel(stats)} years in B2B lead generation and cold email outreach, with ${combinedProjectsLabel(stats)} projects completed across Upwork, Fiverr and direct clients. ${upwork}, a ${stats.fiverrLevel} on Fiverr (${stats.fiverrRating}★), based in Bangladesh and working with clients worldwide.`;
}

/** /about link to /about/founder: photo plus a short intro, on a dark Ink band. */
export function FounderTeaser({ stats }: { stats: FounderStatsContent }) {
  return (
    <Section tone="dark" labelledBy="founder-teaser-heading" className="dot-grid">
      <div className="grid items-center gap-10 md:grid-cols-[auto_1fr] md:gap-14">
        <div className="relative mx-auto w-full max-w-[15rem] md:mx-0 md:w-60" data-reveal>
          {/* Thin terracotta offset border, behind the frame only. */}
          <div
            aria-hidden="true"
            className="border-action-dark/50 absolute inset-0 translate-x-3 translate-y-3 rounded-[1.5rem] border"
          />
          <div className="border-on-dark/10 bg-surface relative overflow-hidden rounded-[1.5rem] border">
            <Image
              src={founderHero}
              alt="Abdullah Al Masum, founder of Outbound BD"
              sizes="15rem"
              className="block h-auto w-full"
            />
          </div>
        </div>

        <div data-reveal>
          <p className="text-on-dark-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action-dark h-px w-8 shrink-0" />
            The founder
          </p>
          <h2 id="founder-teaser-heading" className="type-section-lg text-on-dark mt-5 text-balance">
            Meet Abdullah Al Masum
          </h2>
          <p className="text-on-dark-muted mt-5 max-w-xl text-base leading-relaxed text-pretty md:text-lg">
            {founderTeaserIntro(stats)} He runs every campaign himself.
          </p>
          <Link
            href="/about/founder"
            className="text-on-dark hover:text-action-dark focus-visible:outline-action-dark group mt-8 inline-flex items-center gap-2 rounded-sm text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            About the founder
            <ArrowRightIcon
              width={16}
              height={16}
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      </div>
    </Section>
  );
}
