import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { ButtonLink } from "@/components/public/button";
import { US_SPORTING_GOODS_CASE_STUDY } from "@/components/public/case-studies-data";
import { CaseStudyCard } from "@/components/public/case-study-card";
import { Container } from "@/components/public/container";
import { DeliverabilityCheckerCard } from "@/components/public/deliverability-checker-card";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import {
  INFRASTRUCTURE_SERVICE_SLUG,
  InfrastructurePricingSection,
} from "@/components/public/infrastructure-pricing-section";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "@/components/public/icons";
import { LinkedInResultCard } from "@/components/public/linkedin-result-card";
import { InboxPlacementCard, WarmupCard } from "@/components/public/result-cards";
import { evidenceById, RESULT_CARDS } from "@/components/public/result-cards-data";
import { ResultsLightboxProvider } from "@/components/public/results-lightbox";
import { Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { SERVICE_ICONS } from "@/components/public/service-card";
import { getServiceBySlug, SERVICES, type ServiceDefinition } from "@/components/public/services-data";
import {
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
} from "@/components/public/site-config";
import { getServicePricingLine, PLAN_TOOLS_INCLUDED_NOTE } from "@/lib/pricing-catalog";
import { getPublicInfrastructure } from "@/lib/infrastructure/get-public-infrastructure";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { resolvePricing } from "@/lib/site-content/pricing";

/** The service page that also links to the free deliverability checker. */
const DELIVERABILITY_SERVICE_SLUG = "email-deliverability";

type ServicePageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return SERVICES.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({ params }: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = getServiceBySlug(slug);

  if (!service) {
    return {};
  }

  return {
    title: service.metaTitle,
    description: service.metaDescription,
    alternates: { canonical: `/services/${service.slug}` },
  };
}

const darkLinkClass =
  "text-on-dark hover:text-action-dark focus-visible:outline-action-dark inline-flex items-center gap-2 rounded-sm text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4";

function DarkLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={darkLinkClass}>
      {children}
      <ArrowRightIcon width={16} height={16} aria-hidden="true" />
    </Link>
  );
}

/** Numbered eyebrow plus H2, like the case study page's section headings. */
function NumberedHeading({ number, id, title }: { number: string; id: string; title: string }) {
  return (
    <div>
      <p className="text-ink-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
        <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
        {number}
      </p>
      <h2 id={id} className="type-section-lg text-ink mt-5">
        {title}
      </h2>
    </div>
  );
}

function ProofSection({ service }: { service: ServiceDefinition }) {
  if (service.proof === "linkedin") {
    return (
      <Section id="proof" tone="dark" labelledBy="proof-heading" className="dot-grid">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div id="proof-heading">
            <SectionHeading
              eyebrow="04 · Proof"
              title="Hand-written notes, real numbers"
              tone="canvas"
              size="lg"
              align="left"
            />
            <p className="text-on-dark-muted mt-6 max-w-prose text-base leading-relaxed text-pretty md:text-lg">
              LinkedIn outreach run by hand for a US sporting goods brand, next to its cold email program. Every
              note written personally.
            </p>
            <div className="mt-8">
              <DarkLink href={US_SPORTING_GOODS_CASE_STUDY.href}>{US_SPORTING_GOODS_CASE_STUDY.readLabel}</DarkLink>
            </div>
          </div>
          <div data-reveal>
            <LinkedInResultCard />
          </div>
        </div>
      </Section>
    );
  }

  if (service.proof === "case-study") {
    return (
      <Section id="proof" tone="dark" labelledBy="proof-heading" className="dot-grid">
        <div id="proof-heading">
          <SectionHeading
            eyebrow="04 · Proof"
            title="A full client campaign, step by step"
            description="Real numbers from the original platform screenshots. The client's name stays private."
            tone="canvas"
            size="lg"
          />
        </div>
        <div className="mt-14" data-reveal>
          <CaseStudyCard caseStudy={US_SPORTING_GOODS_CASE_STUDY} headingLevel="h3" />
        </div>
        <div className="mt-10 text-center">
          <DarkLink href="/results">See all results</DarkLink>
        </div>
      </Section>
    );
  }

  const items = [RESULT_CARDS.inboxPlacement, RESULT_CARDS.warmup].map((card) => evidenceById(card.evidenceId));
  return (
    <Section id="proof" tone="dark" labelledBy="proof-heading" className="dot-grid">
      <div id="proof-heading">
        <SectionHeading
          eyebrow="04 · Proof"
          title="Emails that land in the inbox"
          description="Each card is rebuilt from the original platform screenshot."
          tone="canvas"
          size="lg"
        />
      </div>
      <ResultsLightboxProvider items={items}>
        <ul className="mt-14 grid gap-5 lg:grid-cols-3">
          <li className="lg:col-span-2" data-reveal>
            <InboxPlacementCard wide />
          </li>
          <li data-reveal>
            <WarmupCard />
          </li>
        </ul>
      </ResultsLightboxProvider>
      <div className="mt-10 text-center">
        <DarkLink href="/results">See all results</DarkLink>
      </div>
    </Section>
  );
}

export default async function ServicePage({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  const { managedPlans } = resolvePricing(await getSiteContent("pricing"));

  if (!service) {
    notFound();
  }

  // Only the cold email outreach page shows the infrastructure section (see the block's registry paths).
  const infrastructure = service.slug === INFRASTRUCTURE_SERVICE_SLUG ? await getPublicInfrastructure() : null;

  const Icon = SERVICE_ICONS[service.slug];

  return (
    <>
      {/* 1. Hero, on plain canvas like the homepage and case study. */}
      <section className="border-hairline border-b">
        <Container className="pt-10 pb-16 md:pt-14 md:pb-20">
          <Link
            href="/services"
            className="text-ink-muted hover:text-action focus-visible:outline-action inline-flex items-center gap-2 rounded-sm text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ArrowLeftIcon width={16} height={16} aria-hidden="true" />
            All services
          </Link>

          <div className="mt-10 flex items-center gap-4 md:mt-12">
            <span aria-hidden="true" className="bg-ink text-on-dark grid size-11 place-items-center rounded-xl">
              <Icon width={20} height={20} />
            </span>
            <p className="text-ink-muted text-xs font-semibold tracking-[0.18em] uppercase">Service</p>
          </div>
          <h1 className="type-hero text-ink mt-6 max-w-4xl text-balance">{service.navLabel}</h1>
          <p className="text-ink-muted mt-6 max-w-2xl text-lg leading-relaxed text-pretty md:text-xl">
            {service.promise}
          </p>
          <div className="mt-9">
            <ButtonLink href={STRATEGY_CALL_HREF} tone="action" size="lg" {...STRATEGY_CALL_LINK_PROPS}>
              {STRATEGY_CALL_LABEL}
            </ButtonLink>
          </div>
          <p className="text-ink before:bg-action mt-10 flex items-start gap-3 text-sm font-semibold before:mt-1 before:h-3.5 before:w-1 before:shrink-0 before:rounded-full before:content-['']">
            {service.resultLine}
          </p>
        </Container>
      </section>

      {/* 2. The problem */}
      <Section tone="canvas" labelledBy="problem-heading">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
          <div data-reveal>
            <NumberedHeading number="01" id="problem-heading" title="The problem" />
          </div>
          <ol className="border-hairline border-t">
            {service.problems.map((problem, index) => (
              <li
                key={problem.title}
                data-reveal
                className="border-hairline grid grid-cols-[auto_1fr] gap-x-5 border-b py-6 md:gap-x-8 md:py-7"
              >
                <span aria-hidden="true" className="font-heading stat-num text-action text-2xl leading-none font-bold">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-heading text-ink text-xl leading-snug font-bold tracking-tight md:text-2xl">
                    {problem.title}
                  </h3>
                  <p className="text-ink-muted mt-2 leading-relaxed">{problem.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* 3. What's included */}
      <Section tone="canvasAlt" labelledBy="included-heading">
        <div className="max-w-3xl" data-reveal>
          <NumberedHeading number="02" id="included-heading" title="What's included" />
        </div>
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {service.included.map((item) => (
            <li
              key={item.title}
              data-reveal
              className="card-static border-hairline bg-surface flex gap-4 rounded-2xl border p-6 md:p-7"
            >
              <span aria-hidden="true" className="bg-action text-on-dark grid size-7 shrink-0 place-items-center rounded-full">
                <CheckIcon width={15} height={15} strokeWidth={2.4} />
              </span>
              <div>
                <h3 className="text-ink font-semibold">{item.title}</h3>
                <p className="text-ink-muted mt-1.5 text-sm leading-relaxed">{item.description}</p>
              </div>
            </li>
          ))}
        </ul>
        {service.tools ? (
          <div className="border-hairline mt-10 flex flex-col gap-4 border-t pt-8 sm:flex-row sm:flex-wrap sm:items-center" data-reveal>
            <p className="text-ink-muted text-xs font-semibold tracking-[0.14em] uppercase">{service.tools.label}</p>
            <ul aria-label={service.tools.label} className="flex flex-wrap gap-2">
              {service.tools.items.map((tool) => (
                <li
                  key={tool}
                  className="border-action/30 bg-surface text-ink rounded-full border px-3.5 py-1.5 text-sm font-semibold"
                >
                  {tool}
                </li>
              ))}
            </ul>
            <p className="text-ink-muted text-sm">{service.tools.note}</p>
          </div>
        ) : null}
      </Section>

      {/* 4. How it works */}
      <Section tone="canvas" labelledBy="how-it-works-heading">
        <div className="max-w-3xl" data-reveal>
          <NumberedHeading number="03" id="how-it-works-heading" title="How it works" />
        </div>
        <ol
          className={`mt-12 grid gap-5 sm:grid-cols-2 ${service.process.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}
        >
          {service.process.map((step, index) => (
            <li
              key={step.title}
              data-reveal
              className="card-static border-hairline bg-surface flex flex-col rounded-2xl border p-6 md:p-7"
            >
              <span aria-hidden="true" className="font-heading stat-num text-action text-5xl leading-none font-bold">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="font-heading text-ink mt-6 text-xl leading-snug font-bold tracking-tight">{step.title}</h3>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">{step.description}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* 5. Proof (dark band) */}
      <ProofSection service={service} />

      {/* 6. Pricing teaser */}
      <Section tone="canvas" compact labelledBy="pricing-teaser-heading">
        <div
          className="border-hairline bg-surface flex flex-col gap-6 rounded-2xl border p-7 md:flex-row md:items-center md:justify-between md:p-10"
          data-reveal
        >
          <div>
            <p className="text-ink-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
              <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
              Pricing
            </p>
            <h2
              id="pricing-teaser-heading"
              className="font-heading text-ink mt-4 text-2xl leading-snug font-bold tracking-tight text-balance md:text-3xl"
            >
              {getServicePricingLine(service.pricing, managedPlans)}
            </h2>
            {service.channel === "email" ? (
              <p className="text-ink-muted mt-2 text-sm">{PLAN_TOOLS_INCLUDED_NOTE}</p>
            ) : null}
          </div>
          <ButtonLink href="/pricing" tone="outline" size="lg" className="shrink-0">
            See pricing
          </ButtonLink>
        </div>
        {service.slug === DELIVERABILITY_SERVICE_SLUG ? <DeliverabilityCheckerCard className="mt-5" /> : null}
      </Section>

      {/* 7. Cold email infrastructure (cold email outreach only) */}
      {infrastructure ? (
        <InfrastructurePricingSection
          infrastructure={infrastructure.infrastructure}
          workspaceAvailable={infrastructure.workspaceAvailable}
          tone="canvasAlt"
        />
      ) : null}

      {/* 8. Final CTA */}
      <FinalCtaSection
        heading={`Ready to talk about ${service.sentenceName}?`}
        secondaryHref="/services"
        secondaryLabel="See all services"
        emphasis
      />
    </>
  );
}
