import type { Metadata } from "next";
import Link from "next/link";

import { US_SPORTING_GOODS_CASE_STUDY } from "@/components/public/case-studies-data";
import { CaseStudyCard } from "@/components/public/case-study-card";
import { Container } from "@/components/public/container";
import { DarkTestimonialCard } from "@/components/public/dark-testimonial-card";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import {
  FOUNDER_HOW_I_WORK,
  founderPageStats,
  founderProfiles,
  FOUNDER_PROOF,
  founderStory,
  FOUNDER_TECHNICAL,
} from "@/components/public/founder-page-copy";
import { FounderSection } from "@/components/public/founder-section";
import { ArrowRightIcon, ArrowUpRightIcon, UsersIcon } from "@/components/public/icons";
import { MarketplaceLogo } from "@/components/public/marketplace-links";
import { ProofBarSection } from "@/components/public/proof-bar-section";
import { Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { EXTERNAL_LINK_PROPS } from "@/components/public/site-config";
import { StatsStrip } from "@/components/public/stats-strip";
import { getFeaturedTestimonials } from "@/components/public/testimonials-section";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import {
  combinedProjectsLabel,
  upworkJobSuccessLabel,
  upworkStatusLabel,
  yearsOfExperienceLabel,
} from "@/lib/site-content/founder-stats";
import { visibleTestimonials } from "@/lib/site-content/testimonials";

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getSiteContent("founder-stats");
  return {
    title: "About the Founder",
    description: `Abdullah Al Masum, founder of Outbound BD: ${yearsOfExperienceLabel(stats)} years in B2B lead generation and cold email outreach, ${combinedProjectsLabel(stats)} projects completed across Upwork, Fiverr and direct clients. ${upworkStatusLabel(stats)} (${upworkJobSuccessLabel(stats)}) and ${stats.fiverrLevel} on Fiverr, based in Bangladesh and working with clients worldwide.`,
    alternates: { canonical: "/about/founder" },
  };
}

const darkLinkClass =
  "text-on-dark hover:text-action-dark focus-visible:outline-action-dark inline-flex items-center gap-2 rounded-sm text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4";

function ProfileIcon({ platform }: { platform: ReturnType<typeof founderProfiles>["items"][number]["platform"] }) {
  return (
    <span aria-hidden="true" className="bg-canvas-alt text-ink grid size-11 place-items-center rounded-full">
      {platform === "LinkedIn" ? (
        // A generic icon, never the LinkedIn logo (see icons.tsx).
        <UsersIcon width={19} height={19} />
      ) : (
        <MarketplaceLogo platform={platform} tone="black" />
      )}
    </span>
  );
}

export default async function FounderPage() {
  const [stats, testimonialsContent] = await Promise.all([
    getSiteContent("founder-stats"),
    getSiteContent("testimonials"),
  ]);
  const testimonials = getFeaturedTestimonials(visibleTestimonials(testimonialsContent));
  const story = founderStory(stats);
  const profiles = founderProfiles(stats);

  return (
    <>
      <Container className="pt-8">
        <nav aria-label="Breadcrumb" className="text-ink-muted text-sm">
          <Link href="/about" className="hover:text-ink transition-colors">
            About
          </Link>
          <span className="mx-2">/</span>
          <span className="text-ink/70">The Founder</span>
        </nav>
      </Container>

      {/* 1. Hero: the wide photo with the heading on the wall. */}
      <FounderSection stats={stats} />

      {/* 2-3. Short story, then the shared stats strip. */}
      <Section tone="canvas" labelledBy="story-heading" paddingClassName="pt-12 pb-20 md:pt-16 md:pb-24">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div id="story-heading">
            <SectionHeading eyebrow={story.eyebrow} title={story.heading} align="left" />
          </div>
          <div className="space-y-5 lg:pt-10" data-reveal>
            {story.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-ink-muted text-lg leading-relaxed text-pretty">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
        <StatsStrip stats={founderPageStats(stats)} className="mt-14 md:mt-16" />
      </Section>

      {/* 4. How I work */}
      <Section tone="canvasAlt" labelledBy="how-i-work-heading">
        <div id="how-i-work-heading">
          <SectionHeading eyebrow={FOUNDER_HOW_I_WORK.eyebrow} title={FOUNDER_HOW_I_WORK.heading} align="left" />
        </div>
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {FOUNDER_HOW_I_WORK.items.map((item, index) => (
            <li
              key={item.title}
              data-reveal
              className="card-static border-hairline bg-surface flex flex-col rounded-2xl border p-6 md:p-7"
            >
              <span aria-hidden="true" className="font-heading stat-num text-action text-5xl leading-none font-bold">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="font-heading text-ink mt-6 text-xl leading-snug font-bold tracking-tight">{item.title}</h3>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">{item.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* 5. Why the technical side matters (dark band) */}
      <Section tone="dark" labelledBy="technical-heading" className="dot-grid">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <div id="technical-heading">
              <SectionHeading
                eyebrow={FOUNDER_TECHNICAL.eyebrow}
                title={FOUNDER_TECHNICAL.heading}
                tone="canvas"
                size="lg"
                align="left"
              />
            </div>
            <p className="text-on-dark-muted mt-6 max-w-prose text-base leading-relaxed text-pretty md:text-lg">
              {FOUNDER_TECHNICAL.body}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <p className="text-on-dark-muted text-xs font-semibold tracking-[0.14em] uppercase">
                {FOUNDER_TECHNICAL.stackLabel}
              </p>
              <ul aria-label={FOUNDER_TECHNICAL.stackLabel} className="flex flex-wrap gap-2">
                {FOUNDER_TECHNICAL.stack.map((tech) => (
                  <li
                    key={tech}
                    className="border-action-dark/50 text-on-dark rounded-full border px-3.5 py-1.5 text-sm font-semibold"
                  >
                    {tech}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <ul className="grid gap-4 self-center">
            {FOUNDER_TECHNICAL.builds.map((build) => (
              <li
                key={build.title}
                data-reveal
                className="border-on-dark/10 bg-on-dark/[0.04] flex gap-4 rounded-2xl border p-6"
              >
                <span aria-hidden="true" className="bg-action-dark mt-2 size-2 shrink-0 rounded-full" />
                <div>
                  <h3 className="text-on-dark font-semibold">{build.title}</h3>
                  <p className="text-on-dark-muted mt-1.5 text-sm leading-relaxed">{build.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* 6. Tools: the homepage marquee, without the marketplace badges. */}
      <ProofBarSection showBadges={false} />

      {/* 7. Proof: featured case study plus three reviews (dark band) */}
      <Section tone="dark" labelledBy="proof-heading" className="dot-grid">
        <div id="proof-heading">
          <SectionHeading
            eyebrow={FOUNDER_PROOF.eyebrow}
            title={FOUNDER_PROOF.heading}
            description={FOUNDER_PROOF.description}
            tone="canvas"
            size="lg"
          />
        </div>
        <div className="mt-14" data-reveal>
          <CaseStudyCard caseStudy={US_SPORTING_GOODS_CASE_STUDY} headingLevel="h3" />
        </div>
        <ul className="mt-5 grid gap-5 lg:grid-cols-3">
          {testimonials.map((testimonial) => (
            <li key={testimonial.id} data-reveal>
              <DarkTestimonialCard testimonial={testimonial} />
            </li>
          ))}
        </ul>
        <div className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-4">
          <Link href="/results" className={darkLinkClass}>
            {FOUNDER_PROOF.resultsLabel}
            <ArrowRightIcon width={16} height={16} aria-hidden="true" />
          </Link>
          <Link href="/testimonials" className={darkLinkClass}>
            {FOUNDER_PROOF.testimonialsLabel}
            <ArrowRightIcon width={16} height={16} aria-hidden="true" />
          </Link>
        </div>
      </Section>

      {/* 8. Profiles */}
      <Section tone="canvas" compact labelledBy="profiles-heading">
        <div id="profiles-heading">
          <SectionHeading eyebrow={profiles.eyebrow} title={profiles.heading} align="left" />
        </div>
        <ul className="mt-12 grid gap-5 md:grid-cols-3">
          {profiles.items.map((profile) => (
            <li key={profile.platform} data-reveal>
              <a
                href={profile.href}
                {...EXTERNAL_LINK_PROPS}
                className="card-interactive border-hairline bg-surface focus-visible:outline-action group flex h-full flex-col rounded-2xl border p-6 focus-visible:outline-2 focus-visible:outline-offset-4 md:p-7"
              >
                <ProfileIcon platform={profile.platform} />
                <span className="font-heading text-ink mt-5 text-xl font-bold tracking-tight">{profile.platform}</span>
                <span className="text-ink-muted mt-2 flex-1 text-sm leading-relaxed">{profile.body}</span>
                <span className="text-action group-hover:text-action-hover mt-6 inline-flex items-center gap-1.5 text-sm font-semibold">
                  {profiles.linkLabel}
                  <ArrowUpRightIcon width={14} height={14} aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Section>

      {/* 9. Final CTA */}
      <FinalCtaSection
        heading="Ready to talk about your outbound program?"
        secondaryHref="/contact"
        secondaryLabel="Request a Proposal"
        emphasis
      />
    </>
  );
}
