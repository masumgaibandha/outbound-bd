import Image from "next/image";
import Link from "next/link";

import type { CaseStudy } from "@/components/public/case-studies-data";
import { ArrowRightIcon } from "@/components/public/icons";

type CaseStudyCardProps = {
  caseStudy: CaseStudy;
  /** Heading level of the card title, so it nests correctly on each page. */
  headingLevel?: "h2" | "h3";
};

/**
 * One case study as a wide card: thumbnail, title, three key stats and a
 * link. The title link stretches over the whole card (`after:inset-0`), so
 * the card is clickable without nesting the stats inside a link.
 */
export function CaseStudyCard({ caseStudy, headingLevel: Heading = "h2" }: CaseStudyCardProps) {
  return (
    <article className="card-interactive border-hairline bg-surface group relative grid overflow-hidden rounded-2xl border md:grid-cols-[0.9fr_1.1fr]">
      <div className="bg-canvas-alt border-hairline border-b md:border-r md:border-b-0">
        <Image
          src={caseStudy.thumbnail}
          alt={caseStudy.thumbnailAlt}
          sizes="(min-width: 1152px) 31rem, (min-width: 768px) 45vw, 100vw"
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex flex-col p-7 md:p-10">
        <p className="text-ink-muted text-xs font-semibold tracking-[0.14em] uppercase">
          {caseStudy.cardTag}
        </p>
        <Heading className="font-heading text-ink mt-4 text-2xl leading-tight tracking-tight text-balance md:text-3xl">
          <Link
            href={caseStudy.href}
            className="focus-visible:outline-action rounded-sm after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            {caseStudy.hero.heading}
          </Link>
        </Heading>

        <dl className="border-hairline mt-7 grid grid-cols-3 border-y">
          {caseStudy.cardStats.map((stat, index) => (
            <div
              key={stat.label}
              className={`border-hairline flex flex-col-reverse py-4 ${index === 0 ? "pr-3" : "border-l px-3"}`}
            >
              <dt className="text-ink-muted mt-1.5 text-xs sm:text-sm">{stat.label}</dt>
              <dd className="font-heading stat-num text-ink text-2xl leading-none font-bold tracking-tight md:text-3xl">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        <p
          aria-hidden="true"
          className="text-action group-hover:text-action-hover mt-auto inline-flex items-center gap-2 pt-7 text-sm font-semibold"
        >
          {caseStudy.readLabel}
          <ArrowRightIcon
            width={16}
            height={16}
            className="transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </p>
      </div>
    </article>
  );
}
