import Link from "next/link";
import type { ReactNode } from "react";

import { HOME_RESULTS } from "@/components/public/home-copy";
import { ResultsLightboxProvider, ScreenshotButton } from "@/components/public/home-results-lightbox";
import { ArrowRightIcon } from "@/components/public/icons";

// Server component: the cards render to static HTML. Only the screenshot
// buttons and the (lazy-loaded) lightbox in home-results-lightbox.tsx hydrate.

const cardBase =
  "flex h-full flex-col rounded-2xl border border-on-dark/10 bg-on-dark/[0.04] p-6 md:p-8";

function Tag({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-xs font-semibold tracking-[0.14em] uppercase ${className}`}>{children}</p>
  );
}

function WarmupDonut({ inbox, total }: { inbox: number; total: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const filled = total === 0 ? 0 : (inbox / total) * circumference;
  return (
    <svg viewBox="0 0 100 100" className="size-32 shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="11" className="stroke-on-dark/10" />
      <circle
        cx="50"
        cy="50"
        r={radius}
        fill="none"
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray={`${filled} ${circumference}`}
        className="stroke-action-dark"
      />
    </svg>
  );
}

export function HomeResultsGrid() {
  const { featured, inboxPlacement, warmup, campaignScale, campaignSteady } = HOME_RESULTS;
  const muted = "text-on-dark-muted";

  const screenshotLabel = HOME_RESULTS.viewScreenshotLabel;

  return (
    <ResultsLightboxProvider>
      <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* Featured case study */}
        <li className="md:col-span-2" data-reveal>
          <article className="bg-action text-on-dark flex h-full flex-col rounded-2xl p-7 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)] md:p-10">
            <Tag className="text-on-dark/85">{featured.tag}</Tag>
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
              {/* TODO: shown once HOME_RESULTS.featured.caseStudyPublished is true (see home-copy.ts). */}
              {featured.caseStudyPublished ? (
                <Link
                  href={featured.caseStudyHref}
                  className="bg-canvas text-ink hover:bg-surface focus-visible:outline-on-dark inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {featured.caseStudyLabel}
                  <ArrowRightIcon width={16} height={16} aria-hidden="true" />
                </Link>
              ) : null}
              <ScreenshotButton index={0} label={screenshotLabel} className="text-on-dark hover:text-canvas" />
            </div>
          </article>
        </li>

        {/* Inbox placement */}
        <li data-reveal>
          <article className={cardBase}>
            <Tag className={muted}>{inboxPlacement.tag}</Tag>
            <p className="font-heading stat-num text-on-dark mt-5 text-6xl leading-none font-bold tracking-tight">
              {inboxPlacement.value}
            </p>
            <p className="text-on-dark mt-2 font-semibold">{inboxPlacement.label}</p>
            <p className={`${muted} mt-1 text-sm`}>{inboxPlacement.detail}</p>

            <table className="mt-6 w-full text-left text-sm">
              <caption className="sr-only">Inbox placement by sender and recipient provider</caption>
              <thead>
                <tr className={`${muted} border-on-dark/10 border-b text-xs`}>
                  <th scope="col" className="pb-2 font-medium">Sender → recipient</th>
                  <th scope="col" className="pb-2 text-right font-medium">Inbox</th>
                </tr>
              </thead>
              <tbody>
                {inboxPlacement.rows.map((row) => (
                  <tr key={`${row.sender}-${row.recipient}`} className="border-on-dark/10 text-on-dark border-b last:border-0">
                    <td className="py-2">
                      {row.sender} → {row.recipient}
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums">{row.inbox}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-auto pt-6">
              <ScreenshotButton index={1} label={screenshotLabel} className="text-on-dark hover:text-action-dark" />
            </div>
          </article>
        </li>

        {/* Warm-up */}
        <li data-reveal>
          <article className={cardBase}>
            <Tag className={muted}>{warmup.tag}</Tag>
            <div className="mt-6 flex items-center gap-6">
              <div className="relative">
                <WarmupDonut inbox={warmup.inbox} total={warmup.total} />
                <p className="font-heading stat-num text-on-dark absolute inset-0 grid place-items-center text-2xl font-bold">
                  <span>
                    {warmup.inbox}/{warmup.total}
                  </span>
                </p>
              </div>
              <ul className="space-y-3 text-sm">
                <li className="text-on-dark flex items-center gap-2.5">
                  <span aria-hidden="true" className="bg-action-dark size-2.5 rounded-full" />
                  <span>
                    <strong className="font-semibold">
                      {warmup.inbox} of {warmup.total}
                    </strong>{" "}
                    in inbox
                  </span>
                </li>
                <li className="text-on-dark flex items-center gap-2.5">
                  <span aria-hidden="true" className="bg-on-dark/20 size-2.5 rounded-full" />
                  <span>
                    <strong className="font-semibold">{warmup.spam}</strong> in spam
                  </span>
                </li>
              </ul>
            </div>
            <p className="text-on-dark mt-6 font-semibold">Warm-up emails, all landing in the inbox</p>
            <div className="mt-auto pt-6">
              <ScreenshotButton index={2} label={screenshotLabel} className="text-on-dark hover:text-action-dark" />
            </div>
          </article>
        </li>

        {/* Campaign at scale */}
        <li data-reveal>
          <article className={cardBase}>
            <Tag className={muted}>{campaignScale.tag}</Tag>
            <dl className="mt-6 space-y-5">
              {campaignScale.stats.map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse">
                  <dt className={`${muted} mt-1 text-sm`}>{stat.label}</dt>
                  <dd className="font-heading stat-num text-on-dark text-5xl leading-none font-bold tracking-tight">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-auto pt-6">
              <ScreenshotButton index={3} label={screenshotLabel} className="text-on-dark hover:text-action-dark" />
            </div>
          </article>
        </li>

        {/* Steady campaign */}
        <li data-reveal>
          <article className={cardBase}>
            <Tag className={muted}>{campaignSteady.tag}</Tag>
            <dl className="mt-6 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-5">
              {campaignSteady.stats.map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse">
                  <dt className={`${muted} mt-1 text-sm`}>{stat.label}</dt>
                  <dd className="font-heading stat-num text-on-dark text-4xl leading-none font-bold tracking-tight">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-auto pt-6">
              <ScreenshotButton index={4} label={screenshotLabel} className="text-on-dark hover:text-action-dark" />
            </div>
          </article>
        </li>
      </ul>
    </ResultsLightboxProvider>
  );
}
