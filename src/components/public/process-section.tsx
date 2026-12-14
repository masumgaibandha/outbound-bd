import Link from "next/link";

import { ButtonLink } from "@/components/public/button";
import { HOME_HOW_IT_WORKS } from "@/components/public/home-copy";
import { ArrowUpRightIcon } from "@/components/public/icons";
import { Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import {
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
} from "@/components/public/site-config";

/**
 * The homepage "How it works": three numbered steps, then the booking CTA.
 * The full five-stage process lives on /how-it-works.
 */
export function ProcessSection() {
  return (
    <Section id="process" tone="canvas" labelledBy="process-heading">
      <div id="process-heading">
        <SectionHeading eyebrow={HOME_HOW_IT_WORKS.eyebrow} title={HOME_HOW_IT_WORKS.heading} size="lg" />
      </div>

      <ol className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
        {HOME_HOW_IT_WORKS.steps.map((step) => (
          <li
            key={step.number}
            className="border-hairline bg-surface rounded-[1.5rem] border p-7 sm:p-8"
            data-reveal
          >
            <span className="text-action font-heading text-3xl font-bold tabular-nums" aria-hidden="true">
              {step.number}
            </span>
            <h3 className="text-ink mt-4 text-xl font-bold">
              <span className="sr-only">Step {Number(step.number)}: </span>
              {step.title}
            </h3>
            <p className="text-ink-muted mt-3 text-base leading-relaxed">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex flex-col items-center gap-5">
        <ButtonLink href={STRATEGY_CALL_HREF} tone="action" size="lg" {...STRATEGY_CALL_LINK_PROPS}>
          {STRATEGY_CALL_LABEL}
          <ArrowUpRightIcon width={16} height={16} aria-hidden="true" />
        </ButtonLink>
        <Link
          href={HOME_HOW_IT_WORKS.fullProcessHref}
          className="text-ink decoration-action hover:text-action focus-visible:outline-action rounded-sm text-sm font-medium underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          {HOME_HOW_IT_WORKS.fullProcessLabel}
        </Link>
      </div>
    </Section>
  );
}
