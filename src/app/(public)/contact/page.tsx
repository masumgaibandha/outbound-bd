import type { Metadata } from "next";
import Image from "next/image";

import founderHero from "../../../../public/images/founder/founder-hero.png";
import { ButtonLink } from "@/components/public/button";
import { Container } from "@/components/public/container";
import { ContactForm } from "@/components/public/contact-form";
import { ArrowUpRightIcon, MailIcon, UsersIcon } from "@/components/public/icons";
import { MarketplaceLogo } from "@/components/public/marketplace-links";
import {
  CONTACT_EMAIL,
  EXTERNAL_LINK_PROPS,
  FIVERR_PROFILE_URL,
  LINKEDIN_PROFILE_URL,
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
  UPWORK_PROFILE_URL,
} from "@/components/public/site-config";
import { resolveContactPrefill } from "@/lib/contact-prefill";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { resolvePricing } from "@/lib/site-content/pricing";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Tell me about your outbound goals. I read every message personally and reply within one business day.",
  alternates: { canonical: "/contact" },
};

type ContactPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const NEXT_STEPS = [
  "I review your offer and market.",
  "We talk for 30 minutes.",
  "You get a clear plan and price, no pressure.",
] as const;

const linkClass =
  "text-ink hover:text-action focus-visible:outline-action inline-flex items-center gap-2.5 rounded-sm text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4";

const PROFILE_LINKS = [
  { label: "LinkedIn", href: LINKEDIN_PROFILE_URL },
  { label: "Upwork", href: UPWORK_PROFILE_URL },
  { label: "Fiverr", href: FIVERR_PROFILE_URL },
] as const;

function ProfileLinkIcon({ label }: { label: (typeof PROFILE_LINKS)[number]["label"] }) {
  // LinkedIn gets a generic icon, never its logo (see icons.tsx).
  return label === "LinkedIn" ? (
    <UsersIcon width={18} height={18} className="text-ink-muted" />
  ) : (
    <MarketplaceLogo platform={label} tone="black" />
  );
}

function EyebrowHeading({ children }: { children: string }) {
  return (
    <h2 className="text-ink-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
      <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
      {children}
    </h2>
  );
}

export default async function ContactPage({ searchParams }: ContactPageProps) {
  const params = await searchParams;
  const { managedPlans, oneTimeOffers } = resolvePricing(await getSiteContent("pricing"));
  const { initialService, initialGoals, selectedPlanName } = resolveContactPrefill(
    { plan: firstValue(params.plan), service: firstValue(params.service) },
    [...managedPlans, ...oneTimeOffers],
  );

  return (
    <section className="bg-canvas">
      {/* Desktop: intro and details on the left, the form spanning both rows
          on the right. Mobile: intro, then the form, then the details, so
          the form is never buried under the side content. */}
      <Container className="grid gap-x-14 gap-y-12 pt-14 pb-20 md:pt-16 lg:grid-cols-[0.75fr_1.25fr] lg:grid-rows-[auto_1fr] lg:pt-20 lg:pb-28">
        <div className="lg:col-start-1 lg:row-start-1">
          <p className="text-ink-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            Contact
          </p>
          <h1 className="type-hero text-ink mt-6 text-balance">Tell me about your outbound goals</h1>
          <p className="text-ink-muted mt-6 text-lg leading-relaxed">
            I reply within one business day, usually sooner.
          </p>
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <ContactForm
            initialService={initialService}
            initialGoals={initialGoals}
            selectedPlanName={selectedPlanName}
          />
        </div>

        <div className="flex flex-col gap-10 lg:col-start-1 lg:row-start-2">
          <div>
            <EyebrowHeading>What happens next</EyebrowHeading>
            <ol className="mt-6 space-y-4">
              {NEXT_STEPS.map((step, index) => (
                <li key={step} className="flex items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="border-action/30 text-action font-heading stat-num grid size-10 shrink-0 place-items-center rounded-full border text-lg font-bold"
                  >
                    {index + 1}
                  </span>
                  <span className="text-ink font-medium">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="border-hairline border-t pt-10">
            <EyebrowHeading>Prefer to talk first?</EyebrowHeading>
            <ButtonLink href={STRATEGY_CALL_HREF} tone="outline" size="lg" className="mt-6" {...STRATEGY_CALL_LINK_PROPS}>
              {STRATEGY_CALL_LABEL}
            </ButtonLink>
            <ul className="mt-7 space-y-3.5">
              <li>
                <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
                  <MailIcon width={18} height={18} className="text-ink-muted" />
                  {CONTACT_EMAIL}
                </a>
              </li>
              {PROFILE_LINKS.map((profile) => (
                <li key={profile.label}>
                  <a href={profile.href} {...EXTERNAL_LINK_PROPS} className={linkClass}>
                    <span aria-hidden="true" className="grid w-[18px] place-items-center">
                      <ProfileLinkIcon label={profile.label} />
                    </span>
                    {profile.label}
                    <ArrowUpRightIcon width={14} height={14} aria-hidden="true" className="text-ink-muted" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <figure className="border-hairline flex items-center gap-4 border-t pt-10">
            <div className="border-hairline bg-surface relative size-16 shrink-0 overflow-hidden rounded-full border">
              <Image
                src={founderHero}
                alt=""
                sizes="4rem"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <figcaption className="text-ink text-sm font-semibold">Abdullah Al Masum, Founder</figcaption>
          </figure>
        </div>
      </Container>
    </section>
  );
}
