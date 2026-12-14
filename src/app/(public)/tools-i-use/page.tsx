import type { Metadata } from "next";

import { buttonClass } from "@/components/public/button";
import { Container } from "@/components/public/container";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { ArrowUpRightIcon, InfoIcon } from "@/components/public/icons";
import { Section } from "@/components/public/section";
import { AFFILIATE_LINK_PROPS, AFFILIATE_TOOLS, visitToolLabel } from "@/lib/affiliate-tools";

const TITLE = "Tools I Use to Run Cold Email";
const DESCRIPTION =
  "The cold email tools I use every week for my own outreach and client campaigns: ReachInbox, Instantly, Zapmail and Namecheap. Affiliate links disclosed.";

// No openGraph/twitter override: like /tools and /pricing, the page keeps
// the site share image from src/app/(public)/opengraph-image.png, which an
// override here would drop.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tools-i-use" },
};

export default function ToolsIUsePage() {
  return (
    <>
      <section className="hero-wash border-hairline border-b">
        <Container className="max-w-3xl pt-16 pb-12 text-center sm:pt-20 sm:pb-14">
          <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            My stack
          </p>
          <h1 className="font-heading text-ink type-hero mt-6 text-balance">Tools I use to run cold email</h1>
          <p className="text-ink-muted mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty">
            These are the tools I use every week for my own outreach and client campaigns.
          </p>
          <p
            className="border-hairline bg-surface text-ink-muted mx-auto mt-8 flex max-w-2xl items-start gap-2.5 rounded-xl border p-4 text-left text-sm leading-relaxed"
            data-testid="affiliate-disclosure"
          >
            <InfoIcon width={16} height={16} aria-hidden="true" className="text-action mt-0.5 shrink-0" />
            <span>
              Some links on this page are affiliate links. If you buy through them, I may earn a commission at no extra
              cost to you. I only list tools I use.
            </span>
          </p>
        </Container>
      </section>

      <Section tone="canvas" labelledBy="tools-i-use-heading">
        <h2 id="tools-i-use-heading" className="sr-only">
          Tools
        </h2>
        <ul className="grid gap-5 md:grid-cols-2">
          {AFFILIATE_TOOLS.map((tool) => (
            <li
              key={tool.id}
              className="card-static border-hairline bg-surface flex h-full flex-col rounded-2xl border p-7 md:p-8"
              data-reveal
            >
              <h3 className="font-heading text-ink text-2xl leading-snug font-bold tracking-tight">{tool.name}</h3>
              <p className="text-ink-muted mt-3 flex-1 leading-relaxed">{tool.description}</p>
              <a
                href={tool.url}
                {...AFFILIATE_LINK_PROPS}
                className={buttonClass({ tone: "outline", className: "mt-6 self-start" })}
              >
                {visitToolLabel(tool)}
                <ArrowUpRightIcon width={14} height={14} aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <FinalCtaSection
        heading="Rather have it done for you?"
        description="I set up the domains, inboxes, leads and copy, run the campaigns and book the calls on your calendar."
        showSecondary={false}
      />
    </>
  );
}
