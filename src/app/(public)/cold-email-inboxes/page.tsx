import type { Metadata } from "next";

import { Container } from "@/components/public/container";
import type { FaqEntry } from "@/components/public/faq-data";
import { FaqCategorySection } from "@/components/public/faq-category-section";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { CheckIcon } from "@/components/public/icons";
import { MailboxOrderForm } from "@/components/public/mailbox-order-form";
import { Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { getPublicInfrastructure } from "@/lib/infrastructure/get-public-infrastructure";
import { SETUP_TIME_LINE } from "@/lib/mailbox-order/setup-time";
import { formatPriceCents } from "@/lib/pricing-catalog";
import type { InfrastructureContent } from "@/lib/site-content/infrastructure";

/*
 * The inbox order page. Every price and limit on it comes from the
 * `infrastructure` content block (/admin/content/infrastructure), read
 * through the cached `getPublicInfrastructure()`, so the page stays static
 * and a save in admin refreshes it (the path is in the block's registry
 * entry). No payment happens here: the form sends an order request to
 * /api/mailbox-order and staff send an invoice by hand.
 */

const TITLE = "Order Cold Email Inboxes: Google Workspace and Microsoft 365";

export const metadata: Metadata = {
  title: TITLE,
  description:
    "Order Google Workspace and Microsoft 365 inboxes set up for cold email, on your own domains or domains we buy for you. See your monthly total as you go. No payment online: we send an invoice.",
  alternates: { canonical: "/cold-email-inboxes" },
};

const INCLUDED = [
  "Inboxes created on Google Workspace or Microsoft 365",
  "SPF, DKIM and DMARC set up on every domain",
  "Sender names set up the way you choose",
  "Ready to connect to your sending platform",
  "A short warm-up guide with your login details",
];

const STEPS = [
  { title: "Send your request", body: "Pick your inboxes and domains above." },
  { title: "Get your invoice", body: "We check your order and send an invoice through Payoneer or Wise." },
  { title: "Inboxes go live", body: SETUP_TIME_LINE },
];

function faqEntries(infrastructure: InfrastructureContent): FaqEntry[] {
  const entries: Omit<FaqEntry, "category">[] = [
    {
      id: "minimum",
      question: `Why a minimum of ${infrastructure.inboxMinimum} inboxes?`,
      answer: "Spreading your sending volume across several inboxes keeps each one safe.",
    },
    {
      id: "mix",
      question: "Can I mix Google and Microsoft?",
      answer: `Yes, any split, as long as the total is ${infrastructure.inboxMinimum} or more.`,
    },
    {
      id: "own-domains",
      question: "Do I need my own domains?",
      answer: "No. Bring your own or we buy them for you. Either way, the domains are yours.",
    },
    {
      id: "setup-fee",
      question: "Is there a setup fee?",
      answer: `Yes, a one-time ${formatPriceCents(infrastructure.setupFeeCents)} per order. It covers creating the inboxes, DNS records and sender names.`,
    },
    {
      id: "warm-up",
      question: "Is warm-up included?",
      answer:
        "We hand the inboxes over ready to connect. Turn on warm-up in your sending platform and let it run for 2 to 3 weeks before you start a campaign. We send you a short guide with your login details.",
    },
    {
      id: "setup-time",
      question: "How long does setup take?",
      answer: SETUP_TIME_LINE,
    },
    {
      id: "payment",
      question: "How do I pay?",
      answer: "By invoice, through Payoneer or Wise. There's no card payment on this site.",
    },
    {
      id: "workspace",
      question: "Is a sending workspace included?",
      answer: "No. The ReachInbox sending workspace is an add-on for Outbound BD service clients only.",
    },
    {
      id: "cancel",
      question: "Can I cancel?",
      answer:
        "Yes, any time. Tell us before your next billing date and you won't be charged for the next month. The current month is not refunded. Domains we bought for you are yours, and we transfer them to you.",
    },
  ];
  return entries.map((entry) => ({ ...entry, category: "services" }));
}

export default async function ColdEmailInboxesPage() {
  const { infrastructure } = await getPublicInfrastructure();
  const pills = [`Minimum ${infrastructure.inboxMinimum} inboxes`, "Google, Microsoft or both", "No payment today"];

  return (
    <>
      <section className="hero-wash border-hairline border-b">
        <Container className="max-w-3xl pt-16 pb-12 text-center sm:pt-20 sm:pb-14">
          <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            Sending infrastructure
          </p>
          <h1 className="font-heading text-ink type-hero mt-6 text-balance">Order cold email inboxes</h1>
          <p className="text-ink-muted mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty">
            Google Workspace and Microsoft 365 inboxes set up for cold email, on your own domains or domains we buy
            for you. {formatPriceCents(infrastructure.inboxPriceCents)} per inbox per month.
          </p>
          <ul className="mt-8 flex flex-wrap justify-center gap-2" aria-label="At a glance">
            {pills.map((pill) => (
              <li
                key={pill}
                className="border-hairline bg-surface text-ink rounded-full border px-4 py-1.5 text-sm font-medium"
              >
                {pill}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <Section tone="canvas" labelledBy="included-heading" compact>
        <div id="included-heading">
          <SectionHeading eyebrow="What's included" title="Set up for you, ready to connect" />
        </div>
        <ul className="mx-auto mt-10 grid max-w-4xl gap-x-8 gap-y-4 sm:grid-cols-2">
          {INCLUDED.map((item) => (
            <li key={item} className="text-ink flex items-start gap-3" data-reveal>
              <CheckIcon width={18} height={18} aria-hidden="true" className="text-action mt-1 shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="order" tone="canvasAlt" labelledBy="order-heading">
        <h2 id="order-heading" className="font-heading text-ink type-section text-center text-balance">
          Build your order
        </h2>
        <p className="text-ink-muted mx-auto mt-4 max-w-2xl text-center leading-relaxed text-pretty">
          Your totals update as you go. Sending the form is a request, not a payment.
        </p>
        <div className="mt-12">
          <MailboxOrderForm
            prices={{
              inboxPriceCents: infrastructure.inboxPriceCents,
              inboxMinimum: infrastructure.inboxMinimum,
              domainPricePerYearCents: infrastructure.domainPricePerYearCents,
              setupFeeCents: infrastructure.setupFeeCents,
              inboxesPerDomainMin: infrastructure.inboxesPerDomainMin,
              inboxesPerDomainMax: infrastructure.inboxesPerDomainMax,
            }}
          />
        </div>
      </Section>

      <Section tone="canvas" labelledBy="order-steps-heading">
        <div id="order-steps-heading">
          <SectionHeading eyebrow="Three steps" title="How it works" />
        </div>
        <ol className="mt-12 grid gap-6 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-hairline bg-surface rounded-[1.5rem] border p-7" data-reveal>
              <span className="text-action font-heading text-3xl font-bold tabular-nums" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-ink mt-4 text-xl font-bold">
                <span className="sr-only">Step {index + 1}: </span>
                {step.title}
              </h3>
              <p className="text-ink-muted mt-3 leading-relaxed">{step.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <FaqCategorySection id="inbox-faq" label="Questions about inbox orders" items={faqEntries(infrastructure)} tone="canvasAlt" />

      <FinalCtaSection
        heading="Rather have the whole system run for you?"
        description="We set up the inboxes, find the leads, write the emails and book the calls on your calendar."
        showSecondary={false}
      />
    </>
  );
}
