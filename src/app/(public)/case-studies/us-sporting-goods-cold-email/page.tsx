import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { US_SPORTING_GOODS_CASE_STUDY as CASE_STUDY } from "@/components/public/case-studies-data";
import { CaseStudyScreenshots } from "@/components/public/case-study-screenshots";
import { Container } from "@/components/public/container";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { ArrowLeftIcon } from "@/components/public/icons";
import { Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { publicEnv } from "@/lib/public-env";

// The Open Graph image is the sibling opengraph-image.png (a copy of
// public/case-studies/case-study-thumbnail.png): file-based metadata always
// overrides `openGraph.images`, and without its own file this route would
// inherit the (public) group's generic one.
export const metadata: Metadata = {
  title: CASE_STUDY.metaTitle,
  description: CASE_STUDY.metaDescription,
  alternates: { canonical: CASE_STUDY.href },
  openGraph: {
    type: "article",
    siteName: "Outbound BD",
    url: CASE_STUDY.href,
    title: CASE_STUDY.metaTitle,
    description: CASE_STUDY.metaDescription,
    publishedTime: CASE_STUDY.datePublished,
    authors: ["Abdullah Al Masum"],
  },
  twitter: {
    card: "summary_large_image",
    title: CASE_STUDY.metaTitle,
    description: CASE_STUDY.metaDescription,
  },
};

function articleJsonLd() {
  const baseUrl = publicEnv.NEXT_PUBLIC_APP_URL;
  const url = `${baseUrl}${CASE_STUDY.href}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: CASE_STUDY.hero.heading,
    description: CASE_STUDY.metaDescription,
    image: [`${baseUrl}/case-studies/case-study-thumbnail.png`],
    datePublished: CASE_STUDY.datePublished,
    dateModified: CASE_STUDY.datePublished,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    author: {
      "@type": "Person",
      name: "Abdullah Al Masum",
      url: `${baseUrl}/about/founder`,
    },
    publisher: {
      "@type": "Organization",
      name: "Outbound BD",
      url: baseUrl,
    },
  };
}

const darkCard = "border-on-dark/10 bg-on-dark/[0.04] flex h-full flex-col rounded-2xl border p-6 md:p-8";

function Tag({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-xs font-semibold tracking-[0.14em] uppercase ${className}`}>{children}</p>;
}

/** One LinkedIn funnel row: a bar sized relative to the connection requests sent. */
function FunnelRow({ value, label, of }: { value: number; label: ReactNode; of: number }) {
  const width = `${Math.max((value / of) * 100, 2)}%`;
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-3">
      <dt className="text-on-dark-muted text-sm">{label}</dt>
      <dd className="font-heading stat-num text-on-dark text-3xl leading-none font-bold tracking-tight">
        {value.toLocaleString("en-US")}
      </dd>
      <dd aria-hidden="true" className="bg-on-dark/10 col-span-2 mt-2.5 h-2 overflow-hidden rounded-full">
        <div className="bg-action-dark h-full rounded-full" style={{ width }} />
      </dd>
    </div>
  );
}

export default function UsSportingGoodsCaseStudyPage() {
  const { hero, snapshot, challenge, steps, results, finalCta } = CASE_STUDY;
  const { campaign, fullProgram, linkedin } = results;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd()).replace(/</g, "\\u003c") }}
      />

      {/* 1. Hero + 2. Snapshot */}
      {/* Plain canvas like the homepage hero. No bottom padding: the
          snapshot row's own border closes the hero, and the next section's
          top padding supplies the normal section gap. */}
      <section className="relative">
        <Container className="pt-10 md:pt-14">
          <Link
            href="/case-studies"
            className="text-ink-muted hover:text-action focus-visible:outline-action inline-flex items-center gap-2 rounded-sm text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ArrowLeftIcon width={16} height={16} aria-hidden="true" />
            All case studies
          </Link>

          <p className="text-ink-muted mt-10 flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase md:mt-12">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            {hero.eyebrow}
          </p>
          {/* Lining figures so "4,800" sits at cap height (see stat-num in globals.css). */}
          <h1 className="type-hero text-ink mt-6 max-w-4xl text-balance [font-variant-numeric:lining-nums]">{hero.heading}</h1>
          <p className="text-ink-muted mt-6 max-w-2xl text-lg leading-relaxed text-pretty md:text-xl">
            {hero.subheading}
          </p>
          <ul aria-label="Channels" className="mt-8 flex flex-wrap gap-2">
            {hero.tags.map((tag) => (
              <li
                key={tag}
                className="border-action/30 bg-surface/70 text-ink rounded-full border px-3.5 py-1.5 text-xs font-semibold tracking-wide"
              >
                {tag}
              </li>
            ))}
          </ul>

          <dl className="border-hairline mt-12 grid grid-cols-2 border-y md:mt-14 lg:grid-cols-4">
            {snapshot.map((item, index) => (
              <div
                key={item.label}
                className={`border-hairline flex flex-col gap-2 px-4 py-5 sm:px-6 md:py-6 lg:px-8 ${
                  ["", "border-l", "border-t lg:border-t-0 lg:border-l", "border-l border-t lg:border-t-0"][index] ?? ""
                }`}
              >
                <dt className="text-ink-muted text-xs font-semibold tracking-[0.14em] uppercase">{item.label}</dt>
                <dd className="text-ink text-base font-semibold md:text-lg">{item.value}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* 3. The challenge */}
      <Section tone="canvas" labelledBy="challenge-heading">
        <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16" data-reveal>
          <div>
            <p className="text-ink-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
              <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
              01
            </p>
            <h2 id="challenge-heading" className="type-section-lg text-ink mt-5">
              {challenge.heading}
            </h2>
          </div>
          <p className="font-heading text-ink text-2xl leading-snug text-pretty md:text-3xl md:leading-snug">
            {challenge.body}
          </p>
        </div>
      </Section>

      {/* 4. What I did */}
      <Section tone="canvasAlt" labelledBy="what-i-did-heading">
        <div className="max-w-3xl" data-reveal>
          <p className="text-ink-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            02
          </p>
          <h2 id="what-i-did-heading" className="type-section-lg text-ink mt-5">
            {steps.heading}
          </h2>
        </div>
        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.items.map((step, index) => (
            <li
              key={step}
              data-reveal
              className="card-static border-hairline bg-surface flex items-center gap-5 rounded-2xl border p-5 sm:flex-col sm:items-start sm:gap-6 sm:p-6 md:p-7"
            >
              <span
                aria-hidden="true"
                className="font-heading stat-num text-action shrink-0 text-4xl leading-none font-bold sm:text-5xl"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="text-ink text-base leading-relaxed font-medium">{step}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* 5. Results */}
      <Section id="results" tone="dark" labelledBy="results-heading" className="dot-grid">
        <div id="results-heading">
          <SectionHeading eyebrow="03" title={results.heading} tone="canvas" size="lg" />
        </div>

        <ul className="mt-14 grid gap-5 md:grid-cols-2">
          {/* One campaign, first 6 weeks */}
          <li className="md:col-span-2" data-reveal>
            <article className="bg-action text-on-dark grid gap-8 rounded-2xl p-7 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)] md:p-10 lg:grid-cols-[1fr_1.1fr] lg:items-end lg:gap-12">
              <div>
                <Tag className="text-on-dark/85">{campaign.tag}</Tag>
                <p className="text-on-dark/85 mt-1.5 text-sm">{campaign.period}</p>
                <p className="mt-6 flex flex-wrap items-end gap-x-5 gap-y-2">
                  <span className="font-heading stat-num text-8xl leading-[0.85] font-bold tracking-tight md:text-9xl">
                    {campaign.value}
                  </span>
                  <span className="font-heading pb-2 text-2xl leading-tight font-bold md:text-3xl">
                    {campaign.label}
                  </span>
                </p>
                <p className="text-on-dark/90 mt-5 max-w-md text-base leading-relaxed md:text-lg">{campaign.note}</p>
              </div>
              <dl className="grid grid-cols-3 gap-3">
                {campaign.stats.map((stat) => (
                  <div key={stat.label} className="bg-ink/25 flex flex-col-reverse justify-end rounded-xl p-4 md:p-5">
                    <dt className="text-on-dark/85 mt-1.5 text-xs font-medium sm:text-sm">{stat.label}</dt>
                    <dd className="font-heading stat-num text-2xl leading-none font-bold sm:text-3xl md:text-4xl">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          </li>

          {/* Full program */}
          <li data-reveal>
            <article className={darkCard}>
              <Tag className="text-on-dark-muted">{fullProgram.tag}</Tag>
              <p className="text-on-dark-muted mt-1.5 text-sm">{fullProgram.period}</p>
              <dl className="mt-7 grid grid-cols-2 gap-5">
                {fullProgram.stats.map((stat) => (
                  <div key={stat.label} className="flex flex-col-reverse">
                    <dt className="text-on-dark-muted mt-1.5 text-sm">{stat.label}</dt>
                    <dd className="font-heading stat-num text-on-dark text-5xl leading-none font-bold tracking-tight">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto pt-7">
                <dl className="border-action-dark/30 bg-action-dark/10 flex flex-col-reverse rounded-xl border p-5">
                  <dt className="text-on-dark mt-2 text-sm leading-snug">{fullProgram.multiplier.label}</dt>
                  <dd className="font-heading stat-num text-action-dark text-5xl leading-none font-bold tracking-tight">
                    {fullProgram.multiplier.value}
                  </dd>
                </dl>
              </div>
            </article>
          </li>

          {/* LinkedIn */}
          <li data-reveal>
            <article className={darkCard}>
              <Tag className="text-on-dark-muted">{linkedin.tag}</Tag>
              <p className="text-on-dark-muted mt-1.5 text-sm">{linkedin.period}</p>
              <dl className="mt-7 space-y-6">
                <FunnelRow value={linkedin.requests} of={linkedin.requests} label="Connection requests" />
                <FunnelRow
                  value={linkedin.accepted}
                  of={linkedin.requests}
                  label={
                    <>
                      Accepted <span className="text-on-dark font-semibold">({linkedin.acceptedRate})</span>
                    </>
                  }
                />
                <FunnelRow value={linkedin.leads} of={linkedin.requests} label="Leads" />
              </dl>
            </article>
          </li>
        </ul>

        <div className="border-on-dark/10 mt-14 border-t pt-10">
          <h3 className="font-heading text-on-dark text-2xl tracking-tight">{results.screenshotsHeading}</h3>
          <div className="mt-6">
            <CaseStudyScreenshots items={results.screenshots} viewLabel={results.viewScreenshotLabel} />
          </div>
        </div>
      </Section>

      {/* 6. Final CTA. A hairline keeps it from merging into the dark Results band above. */}
      <div aria-hidden="true" className="bg-ink">
        <Container>
          <div className="border-on-dark/10 border-t" />
        </Container>
      </div>
      <FinalCtaSection heading={finalCta.heading} showSecondary={false} emphasis />
    </>
  );
}
