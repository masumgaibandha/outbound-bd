import type { Metadata } from "next";
import Link from "next/link";
import type { ComponentType, SVGProps } from "react";

import { Container } from "@/components/public/container";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { ArrowRightIcon, ChartIcon, InboxIcon, PenLineIcon, ShieldIcon } from "@/components/public/icons";
import { Section } from "@/components/public/section";
import { TOOLS, type ToolDefinition, type ToolSlug } from "@/components/public/tools-data";

export const metadata: Metadata = {
  title: "Free Cold Email Tools",
  description:
    "Free tools for B2B cold email: check your domain's email deliverability (SPF, DKIM, DMARC, MX) in seconds, with more calculators and graders on the way.",
  alternates: { canonical: "/tools" },
};

const TOOL_ICONS: Record<ToolSlug, ComponentType<SVGProps<SVGSVGElement>>> = {
  "email-deliverability-checker": ShieldIcon,
  "infrastructure-calculator": InboxIcon,
  "cold-email-copy-grader": PenLineIcon,
  "roi-calculator": ChartIcon,
};

function ToolCard({ tool }: { tool: ToolDefinition }) {
  const Icon = TOOL_ICONS[tool.slug];
  const live = tool.status === "live" && tool.href;

  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span
          aria-hidden="true"
          className={`grid size-11 place-items-center rounded-xl ${live ? "bg-action text-on-dark" : "bg-canvas-alt text-ink-muted"}`}
        >
          <Icon width={20} height={20} />
        </span>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            live ? "bg-success/10 text-success" : "bg-canvas-alt text-ink-muted"
          }`}
        >
          {live ? "Free, live now" : "Coming soon"}
        </span>
      </div>
      <h3 className={`font-heading mt-6 text-2xl leading-snug font-bold tracking-tight ${live ? "text-ink" : "text-ink/70"}`}>
        {tool.name}
      </h3>
      <p className="text-ink-muted mt-3 leading-relaxed">{tool.description}</p>
      {live ? (
        <span className="text-action mt-6 inline-flex items-center gap-2 text-sm font-semibold">
          Run the check
          <ArrowRightIcon
            width={16}
            height={16}
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none"
          />
        </span>
      ) : null}
    </>
  );

  if (live) {
    return (
      <Link
        href={tool.href!}
        className="group card-static border-hairline bg-surface hover:border-action/50 focus-visible:outline-action flex h-full flex-col rounded-2xl border p-7 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 md:p-8"
      >
        {body}
      </Link>
    );
  }
  return (
    <div className="border-hairline bg-canvas flex h-full flex-col rounded-2xl border border-dashed p-7 md:p-8">{body}</div>
  );
}

export default function ToolsPage() {
  return (
    <>
      <section className="hero-wash border-hairline border-b">
        <Container className="max-w-3xl pt-16 pb-12 text-center sm:pt-20 sm:pb-14">
          <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            Free tools
          </p>
          <h1 className="font-heading text-ink type-hero mt-6 text-balance">Free tools for better cold email</h1>
          <p className="text-ink-muted mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty">
            Quick checks we use with our own clients, free to run, no signup needed.
          </p>
        </Container>
      </section>

      <Section tone="canvas" labelledBy="tools-heading">
        <h2 id="tools-heading" className="sr-only">
          Tools
        </h2>
        <ul className="grid gap-5 md:grid-cols-2" data-testid="tools-grid">
          {TOOLS.map((tool) => (
            <li key={tool.slug} data-reveal>
              <ToolCard tool={tool} />
            </li>
          ))}
        </ul>
      </Section>

      <FinalCtaSection
        heading="Rather have an expert look?"
        description="Book a call and we'll review your domains, inboxes and copy with you, and tell you honestly what to fix first."
        secondaryHref="/services/email-deliverability"
        secondaryLabel="Deliverability service"
      />
    </>
  );
}
