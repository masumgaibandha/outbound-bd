import type { Metadata } from "next";

import { Container } from "@/components/public/container";
import { DarkTestimonialCard } from "@/components/public/dark-testimonial-card";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { ArrowUpRightIcon } from "@/components/public/icons";
import { MarketplaceLogo } from "@/components/public/marketplace-links";
import { DarkBandDivider, Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { EXTERNAL_LINK_PROPS } from "@/components/public/site-config";
import {
  type PlatformCard,
  TRACK_RECORD_CATEGORIES,
  TRACK_RECORD_PROFILES,
  TRACK_RECORD_REVIEWS,
  trackRecordHero,
  trackRecordPlatforms,
} from "@/components/public/track-record-copy";
import {
  combinedProjectsLabel,
  fiverrSummaryLabel,
  upworkStatusLabel,
  yearsOfExperienceLabel,
} from "@/lib/site-content/founder-stats";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { TESTIMONIAL_SOURCES, visibleTestimonials } from "@/lib/site-content/testimonials";

/*
 * Static like /results: both blocks are cached reads (see getSiteContent),
 * and "/track-record" is in the founder-stats and testimonials registry
 * paths, so a save from /admin/content refreshes this page.
 */

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getSiteContent("founder-stats");
  return {
    title: "Track record",
    description: `Abdullah Al Masum's track record: ${combinedProjectsLabel(stats)} projects completed across Upwork, Fiverr and direct clients over ${yearsOfExperienceLabel(stats)} years. ${upworkStatusLabel(stats)}, Fiverr ${fiverrSummaryLabel(stats)}.`,
    alternates: { canonical: "/track-record" },
  };
}

const profileLinkClass =
  "text-ink hover:text-action focus-visible:outline-action inline-flex items-center gap-2 rounded-sm text-sm font-semibold underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4";

function PlatformIcon({ id }: { id: PlatformCard["id"] }) {
  if (id === "upwork") return <MarketplaceLogo platform="Upwork" tone="black" />;
  if (id === "fiverr") return <MarketplaceLogo platform="Fiverr" tone="black" />;
  return null;
}

function ProfileLink({ href, label, platform }: { href: string; label: string; platform: "Upwork" | "Fiverr" }) {
  return (
    <a href={href} {...EXTERNAL_LINK_PROPS} className={profileLinkClass}>
      <MarketplaceLogo platform={platform} tone="black" />
      {label}
      <ArrowUpRightIcon width={14} height={14} aria-hidden="true" className="shrink-0" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export default async function TrackRecordPage() {
  const [stats, testimonialsContent] = await Promise.all([
    getSiteContent("founder-stats"),
    getSiteContent("testimonials"),
  ]);
  const hero = trackRecordHero(stats);
  const platforms = trackRecordPlatforms(stats);
  const testimonials = visibleTestimonials(testimonialsContent);
  const reviewGroups = TESTIMONIAL_SOURCES.map((source) => ({
    source,
    items: testimonials.filter((testimonial) => testimonial.source === source),
  })).filter((group) => group.items.length > 0);

  return (
    <>
      {/* Plain canvas, like /results. */}
      <section>
        <Container className="max-w-3xl pt-16 pb-16 text-center sm:pt-20 sm:pb-20">
          <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            {hero.eyebrow}
          </p>
          <h1 className="font-heading text-ink type-hero mt-6 text-balance">{hero.heading}</h1>
          <p className="text-ink-muted mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty">{hero.subtext}</p>
          <dl className="border-hairline mx-auto mt-12 grid max-w-xl grid-cols-2 border-y">
            {hero.stats.map((stat, index) => (
              <div
                key={stat.label}
                className={`border-hairline flex flex-col-reverse px-4 py-6 sm:px-6 ${index > 0 ? "border-l" : ""}`}
              >
                <dt className="text-ink-muted mt-2 text-sm">{stat.label}</dt>
                <dd className="font-heading stat-num text-ink text-4xl leading-none font-bold tracking-tight sm:text-5xl">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <Section id="platforms" tone="canvasAlt" labelledBy="platforms-heading">
        <div id="platforms-heading">
          <SectionHeading eyebrow="Where the work happened" title="Upwork, Fiverr and direct clients" />
        </div>
        <ul className="mt-14 grid gap-6 lg:grid-cols-3">
          {platforms.map((platform) => (
            <li key={platform.id} data-reveal>
              <article
                aria-labelledby={`platform-${platform.id}`}
                className="border-hairline bg-surface flex h-full flex-col rounded-2xl border p-7 shadow-[0_1px_2px_rgba(26,24,21,0.04)] md:p-8"
              >
                <div className="flex items-center gap-2">
                  <PlatformIcon id={platform.id} />
                  <h2 id={`platform-${platform.id}`} className="font-heading text-ink text-2xl">
                    {platform.title}
                  </h2>
                </div>
                <ul className="mt-4 flex flex-wrap gap-2" aria-label={`${platform.title} badges`}>
                  {platform.badges.map((badge) => (
                    <li
                      key={badge}
                      className="bg-action/10 text-action-dark rounded-full px-3 py-1 text-xs font-semibold"
                    >
                      {badge}
                    </li>
                  ))}
                </ul>
                <dl className="border-hairline mt-6 grid grid-cols-3 gap-4 border-y py-5">
                  {platform.stats.map((stat) => (
                    <div key={stat.label} className="flex flex-col-reverse">
                      <dt className="text-ink-muted mt-1 text-xs">{stat.label}</dt>
                      <dd className="font-heading stat-num text-ink text-2xl leading-none font-bold">{stat.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="text-ink-muted mt-5 flex-1 text-sm leading-relaxed">{platform.body}</p>
                {platform.href && platform.linkLabel && platform.id !== "direct" ? (
                  <div className="mt-6">
                    <ProfileLink
                      href={platform.href}
                      label={platform.linkLabel}
                      platform={platform.id === "upwork" ? "Upwork" : "Fiverr"}
                    />
                  </div>
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      </Section>

      {reviewGroups.length > 0 ? (
        <Section id="reviews" tone="dark" labelledBy="reviews-heading" className="dot-grid">
          <div id="reviews-heading">
            <SectionHeading
              eyebrow={TRACK_RECORD_REVIEWS.eyebrow}
              title={TRACK_RECORD_REVIEWS.heading}
              description={TRACK_RECORD_REVIEWS.subtext}
              tone="canvas"
              size="lg"
            />
          </div>
          {reviewGroups.map((group) => (
            <div key={group.source} className="mt-14">
              <h3
                id={`reviews-${group.source.toLowerCase()}`}
                className="text-on-dark flex items-center gap-2 font-sans text-sm font-semibold tracking-[0.12em] uppercase"
              >
                <MarketplaceLogo platform={group.source} tone="white" />
                {group.source} reviews
              </h3>
              <ul
                aria-labelledby={`reviews-${group.source.toLowerCase()}`}
                className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3"
              >
                {group.items.map((testimonial) => (
                  <li key={testimonial.id} data-reveal>
                    <DarkTestimonialCard testimonial={testimonial} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      ) : null}

      {reviewGroups.length > 0 ? <DarkBandDivider /> : null}

      <Section id="work" tone="canvas" labelledBy="work-heading">
        <div id="work-heading">
          <SectionHeading eyebrow={TRACK_RECORD_CATEGORIES.eyebrow} title={TRACK_RECORD_CATEGORIES.heading} />
        </div>
        <ul className="mt-14 grid gap-x-10 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {TRACK_RECORD_CATEGORIES.items.map((item) => (
            <li key={item.title} className="border-hairline border-t pt-6" data-reveal>
              <h3 className="font-heading text-ink text-xl">{item.title}</h3>
              <p className="text-ink-muted mt-3 text-sm leading-relaxed">{item.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="profiles" tone="canvasAlt" compact labelledBy="profiles-heading">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <h2 id="profiles-heading" className="font-heading text-ink type-section text-balance">
            {TRACK_RECORD_PROFILES.heading}
          </h2>
          <p className="text-ink-muted mt-4 text-base leading-relaxed text-pretty md:text-lg">
            {TRACK_RECORD_PROFILES.body}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            <ProfileLink href={stats.upworkProfileUrl} label="Upwork profile" platform="Upwork" />
            <ProfileLink href={stats.fiverrProfileUrl} label="Fiverr profile" platform="Fiverr" />
          </div>
        </div>
      </Section>

      <FinalCtaSection heading="Want this track record working on your pipeline?" showSecondary={false} emphasis />
    </>
  );
}
