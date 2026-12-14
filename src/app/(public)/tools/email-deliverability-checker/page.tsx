import type { Metadata } from "next";
import Link from "next/link";

import { CheckerReviewPopup } from "@/components/public/checker-review-popup";
import { Container } from "@/components/public/container";
import { DeliverabilityChecker } from "@/components/public/deliverability-checker";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { ArrowLeftIcon } from "@/components/public/icons";
import { Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";

const TITLE = "Free Email Deliverability Checker: Test SPF, DKIM, DMARC and MX";
const DESCRIPTION =
  "Check your domain's email deliverability for free. Test SPF, DKIM, DMARC and MX records in seconds, get a score out of 100 and a plain-English fix for every problem. No signup.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | Outbound BD` },
  description: DESCRIPTION,
  alternates: { canonical: "/tools/email-deliverability-checker" },
  // The image comes from opengraph-image.tsx next to this page. Metadata
  // merges shallowly, so type/siteName and the twitter card are repeated
  // here rather than inherited from the root layout.
  openGraph: {
    type: "website",
    siteName: "Outbound BD",
    title: TITLE,
    description: DESCRIPTION,
    url: "/tools/email-deliverability-checker",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const CHECKS = [
  {
    name: "SPF",
    points: 25,
    description:
      "One valid record listing who may send as you (10), within the 10-lookup limit (10), ending in ~all or -all (5). We warn you from 8 lookups.",
  },
  {
    name: "DMARC",
    points: 25,
    description:
      "A record (5) with a quarantine or reject policy (15; p=none earns 0 here) and a report address (5), which is a tip, not a fail.",
  },
  {
    name: "DKIM",
    points: 20,
    description:
      "A signing key on one of the 12 most common selectors, like google, selector1 or k1 (20). Not found earns 10, since you may use a custom one.",
  },
  { name: "MX", points: 15, description: "A mail server, so replies reach you and your domain looks real (15)." },
  {
    name: "Blocklists",
    points: 15,
    description: "Not checked here, so left out of your score: we link you to check.spamhaus.org, which checks it properly.",
  },
];

export default function EmailDeliverabilityCheckerPage() {
  return (
    <>
      <section className="hero-wash border-hairline border-b">
        <Container className="pt-10 pb-16 md:pt-12 md:pb-20">
          <Link
            href="/tools"
            className="text-ink-muted hover:text-action focus-visible:outline-action inline-flex items-center gap-2 rounded-sm text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ArrowLeftIcon width={16} height={16} aria-hidden="true" />
            All free tools
          </Link>
          <div className="mx-auto mt-10 max-w-3xl text-center">
            <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
              <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
              Free tool
            </p>
            <h1 className="font-heading text-ink type-hero mt-6 text-balance">Email Deliverability Checker</h1>
            <p className="text-ink-muted mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty">
              See whether your domain is set up to reach the inbox. We check SPF, DKIM, DMARC and MX in seconds and
              tell you, in plain English, exactly what to fix.
            </p>
          </div>
          <div className="mt-10">
            <DeliverabilityChecker />
          </div>
        </Container>
      </section>

      <Section tone="canvasAlt" labelledBy="what-we-check-heading">
        <div id="what-we-check-heading">
          <SectionHeading
            eyebrow="What we check"
            title="Five checks, one score out of 100"
            description="Everything is read from your public DNS records. We never connect to your website or mail server."
          />
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CHECKS.map((check) => (
            <li key={check.name} className="card-static border-hairline bg-surface rounded-2xl border p-6" data-reveal>
              <p className="font-heading stat-num text-action text-3xl font-bold">{check.points}</p>
              <p className="text-ink-muted text-xs">points</p>
              <h3 className="font-heading text-ink mt-4 text-lg font-bold">{check.name}</h3>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">{check.description}</p>
            </li>
          ))}
        </ul>
      </Section>

      <FinalCtaSection
        heading="Want a specialist to fix it for you?"
        description="We set up and repair SPF, DKIM, DMARC and sending infrastructure for B2B teams."
        secondaryHref="/services/email-deliverability"
        secondaryLabel="Deliverability service"
      />

      {/* Opens at most once per visitor, after 30s or on desktop exit intent. Renders nothing until then. */}
      <CheckerReviewPopup />
    </>
  );
}
