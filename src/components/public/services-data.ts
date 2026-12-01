// Service copy for /services, /services/[slug], the header Services menu,
// the footer, the sitemap and the contact form's service options. No em or
// en dashes anywhere (see tests/lib/agency-copy-no-dashes.test.ts).
//
// Every `resultLine` must be traceable to a real result: the case study
// (case-studies-data.ts) or a campaign evidence screenshot
// (result-cards-data.ts). Never add a figure or client that isn't there.

export type ServiceSlug =
  | "cold-email-outreach"
  | "lead-generation"
  | "email-infrastructure"
  | "email-deliverability"
  | "linkedin-outreach";

/**
 * Which shared result cards the "Proof" band shows:
 * - "inbox": the inbox placement test and sender warm-up cards
 * - "case-study": the US sporting goods case study card
 * - "linkedin": the LinkedIn card from that case study
 */
export type ServiceProof = "inbox" | "case-study" | "linkedin";

/**
 * Which managed plans include the service, for the pricing teaser.
 * "every-plan": all of them. "linkedin-plans": only the plans whose
 * features list LinkedIn outreach (see src/lib/pricing-catalog.ts).
 */
export type ServicePricing = "every-plan" | "linkedin-plans";

export type ServiceDefinition = {
  slug: ServiceSlug;
  navLabel: string;
  /** The name as it reads mid-sentence, e.g. "LinkedIn outreach". */
  sentenceName: string;
  /** "email" services make up the homepage's cold email services grid. */
  channel: "email" | "linkedin";
  shortDescription: string;
  /** One short, evidence-backed result line for the service cards. */
  resultLine: string;
  metaTitle: string;
  metaDescription: string;
  /** The one-line promise under the H1. */
  promise: string;
  problems: { title: string; description: string }[];
  included: { title: string; description: string }[];
  /** Optional tool line under the included checklist. */
  tools?: { label: string; items: string[]; note: string };
  process: { title: string; description: string }[];
  proof: ServiceProof;
  pricing: ServicePricing;
};

export const SERVICES: ServiceDefinition[] = [
  {
    slug: "cold-email-outreach",
    navLabel: "Cold Email Outreach",
    sentenceName: "cold email outreach",
    channel: "email",
    shortDescription:
      "Fully managed cold email programs that turn a defined ICP into booked sales conversations.",
    resultLine: "42 interested leads in 6 weeks for a US sporting goods brand",
    metaTitle: "Cold Email Outreach",
    metaDescription:
      "Managed cold email programs, covering strategy, copywriting, sending, and reply handling, run end to end by one senior operator for B2B teams.",
    promise:
      "A managed cold email program that turns your ideal customer profile into booked sales calls.",
    problems: [
      {
        title: "Pipeline depends on inbound",
        description:
          "Referrals and inbound leads are unpredictable. Cold email adds a channel you can plan revenue around.",
      },
      {
        title: "A past attempt hurt your domain",
        description:
          "Generic blasts from a shared or unwarmed domain can hurt deliverability for months.",
      },
      {
        title: "Past agencies sent generic blasts",
        description:
          "Unqualified volume wastes your sales team's time instead of filling the calendar.",
      },
    ],
    included: [
      {
        title: "ICP & messaging brief",
        description: "Who we target, and why your offer fits their problem, in writing.",
      },
      {
        title: "Verified prospect list",
        description: "Contacts researched and matched to your ICP. No purchased or recycled data.",
      },
      {
        title: "Dedicated sending infrastructure",
        description: "Domains and inboxes kept apart from your company email, warmed before use.",
      },
      {
        title: "Multi-step sequences",
        description: "Copy written by Masum and approved by you before anything sends.",
      },
      {
        title: "Reply handling & booking",
        description: "A human reads every reply. Qualified conversations go straight to your calendar.",
      },
      {
        title: "Weekly report",
        description: "A plain-English summary of what went out, what came back, and what's booked.",
      },
    ],
    process: [
      {
        title: "Discover",
        description: "We map your ICP, offer, and competitive position in a working session.",
      },
      {
        title: "Build",
        description: "We verify your prospect list, set up sending infrastructure, and write the first sequences.",
      },
      {
        title: "Launch",
        description: "Sequences go live on warmed, monitored inboxes, tracked against deliverability and replies.",
      },
      {
        title: "Improve & report",
        description: "We test angles against real reply data and send a weekly readout of what's working.",
      },
    ],
    proof: "case-study",
    pricing: "every-plan",
  },
  {
    slug: "lead-generation",
    navLabel: "Lead Generation",
    sentenceName: "lead generation",
    channel: "email",
    shortDescription:
      "ICP definition and verified, enriched prospect lists, sourced and refreshed on an ongoing basis, not a one-time export.",
    resultLine: "4,800 coaches reached in a single campaign",
    metaTitle: "Lead Generation",
    metaDescription:
      "B2B lead generation: ICP definition, verified and enriched prospect lists, and ongoing data hygiene, matched to your CRM.",
    promise:
      "Verified prospect lists matched to your ideal customer, kept fresh as your market shifts.",
    problems: [
      {
        title: "Sales wastes time on stale lists",
        description: "Outdated or unqualified contacts mean reps spend more time filtering than selling.",
      },
      {
        title: "Purchased data hurts deliverability",
        description: "Scraped or bought lists bounce, and bounces put your sending domain at risk.",
      },
      {
        title: "No shared targeting definition",
        description: "Without a written ICP, every campaign targets slightly differently and results can't be compared.",
      },
    ],
    included: [
      {
        title: "ICP & persona definition",
        description: "A written profile of the accounts and buyers worth targeting.",
      },
      {
        title: "Verified contact lists",
        description: "Contacts filtered by company and tech stack, checked before delivery.",
      },
      {
        title: "Ongoing list refresh",
        description: "Lists updated as your ICP, market, or product shifts.",
      },
      {
        title: "Data hygiene",
        description: "Deduplication, verification, and suppression lists on every batch.",
      },
      {
        title: "CRM-ready handoff",
        description: "Delivered in the format and fields your CRM already expects.",
      },
      {
        title: "Enrichment on request",
        description: "Extra company or tech stack fields added as your targeting evolves.",
      },
    ],
    process: [
      {
        title: "Define the ICP",
        description: "We document the company, tech stack, and buyer criteria with you.",
      },
      {
        title: "Source & verify",
        description: "Contacts are researched and checked for accuracy before they reach your list.",
      },
      {
        title: "Enrich & segment",
        description: "Lists get the fields your team needs and are split into targetable segments.",
      },
      {
        title: "Deliver & refresh",
        description: "Lists land in your preferred format and are refreshed on an agreed cadence.",
      },
    ],
    proof: "case-study",
    pricing: "every-plan",
  },
  {
    slug: "email-infrastructure",
    navLabel: "Email Infrastructure",
    sentenceName: "email infrastructure",
    channel: "email",
    shortDescription:
      "Dedicated sending domains, mailboxes, and authentication setup, isolated from your primary domain and warmed before use.",
    resultLine: "42 of 42 warm-up emails landed in the inbox",
    metaTitle: "Email Infrastructure",
    metaDescription:
      "Cold email sending infrastructure: dedicated domains and mailboxes, SPF/DKIM/DMARC setup, staged warm-up, and monitored rotation.",
    promise:
      "Dedicated domains and inboxes, set up correctly and warmed before a single campaign sends.",
    problems: [
      {
        title: "Your primary domain is at risk",
        description:
          "Cold outreach from your main domain can drag down every email you send, including sales and support.",
      },
      {
        title: "DIY setup is easy to get wrong",
        description: "Misconfigured SPF, DKIM, or DMARC records quietly hurt inbox placement with no warning.",
      },
      {
        title: "No visibility until it's a problem",
        description: "Without monitoring, domain health issues show up only after replies have already dropped.",
      },
    ],
    included: [
      {
        title: "Dedicated domains & inboxes",
        description: "Sending infrastructure kept apart from your primary domain.",
      },
      {
        title: "SPF, DKIM & DMARC setup",
        description: "Authentication records configured and verified before sending starts.",
      },
      {
        title: "Staged warm-up",
        description: "Inboxes warmed gradually before sequences go live at full volume.",
      },
      {
        title: "Inbox rotation & pacing",
        description: "Volume spread across inboxes to keep sending patterns natural.",
      },
      {
        title: "Domain health monitoring",
        description: "Ongoing checks for blocklist status and authentication drift.",
      },
      {
        title: "Capacity planning",
        description: "Inbox and domain counts sized to your target sending volume.",
      },
    ],
    process: [
      {
        title: "Provision",
        description: "We register or connect the domains and inboxes your volume needs.",
      },
      {
        title: "Authenticate",
        description: "SPF, DKIM, and DMARC are configured and verified for every domain.",
      },
      {
        title: "Warm up",
        description: "Inboxes go through a gradual warm-up before full sequence volume begins.",
      },
      {
        title: "Monitor & rotate",
        description: "We track domain health continuously and rotate volume to keep patterns natural.",
      },
    ],
    proof: "inbox",
    pricing: "every-plan",
  },
  {
    slug: "email-deliverability",
    navLabel: "Email Deliverability",
    sentenceName: "email deliverability",
    channel: "email",
    shortDescription:
      "Ongoing monitoring and protection of sender reputation for domains already sending: diagnosis, remediation, and continuous tracking.",
    resultLine: "98.29% inbox placement in a 3,975 email test",
    metaTitle: "Email Deliverability",
    metaDescription:
      "Ongoing cold email deliverability monitoring: audits, bounce and spam-complaint tracking, blocklist monitoring, and remediation.",
    promise:
      "Keep your emails landing in the inbox next quarter, not just at launch.",
    problems: [
      {
        title: "Emails that used to land now don't",
        description: "Inbox placement can slip gradually, with no single obvious cause, until replies drop off.",
      },
      {
        title: "Bounce or complaint rates are climbing",
        description: "Rising negative signals without a clear diagnosis put your whole program at risk.",
      },
      {
        title: "A past vendor damaged your reputation",
        description: "Recovering domain trust takes a deliberate remediation plan, not pausing and hoping.",
      },
    ],
    included: [
      {
        title: "Deliverability audit",
        description: "A full review of domains, inboxes, and authentication records.",
      },
      {
        title: "Bounce & complaint monitoring",
        description: "Ongoing tracking, with volume pulled back if negative signals rise.",
      },
      {
        title: "Blocklist monitoring",
        description: "Continuous checks across major blocklists, with alerts on any listing.",
      },
      {
        title: "Remediation plan",
        description: "Specific fixes for authentication, warm-up pacing, or content issues.",
      },
      {
        title: "Inbox placement checks",
        description: "Ongoing visibility into where your emails actually land.",
      },
      {
        title: "Domain health reporting",
        description: "Regular reporting on the state of every sending domain.",
      },
    ],
    process: [
      {
        title: "Audit",
        description: "We review your domains, inboxes, authentication, and send history.",
      },
      {
        title: "Diagnose",
        description: "We find the specific cause behind falling replies or inbox placement.",
      },
      {
        title: "Fix",
        description: "We correct authentication, adjust pacing, and re-warm affected inboxes.",
      },
      {
        title: "Monitor",
        description: "Bounces, complaints, and blocklists are tracked for the whole engagement.",
      },
    ],
    proof: "inbox",
    pricing: "every-plan",
  },
  {
    slug: "linkedin-outreach",
    navLabel: "LinkedIn Outreach",
    sentenceName: "LinkedIn outreach",
    channel: "linkedin",
    shortDescription:
      "Personal connection notes and follow-ups to targeted Sales Navigator lists, with replies handled for you.",
    resultLine: "29 leads from 709 hand-written connection requests",
    metaTitle: "LinkedIn Outreach",
    metaDescription:
      "Hand-written LinkedIn outreach for B2B teams: profile review, Sales Navigator lists, personal connection notes, follow-ups, reply handling, and a weekly report.",
    promise: "Hand-written LinkedIn outreach that starts real conversations.",
    problems: [
      {
        title: "Template messages get ignored",
        description: "Buyers spot copy-paste connection notes at a glance, and skip them.",
      },
      {
        title: "Your profile is hard to replace",
        description: "Aggressive automation can get a LinkedIn account restricted. Safety comes first.",
      },
      {
        title: "No time to do it properly",
        description: "Researching each prospect and writing a real note takes hours most teams don't have.",
      },
    ],
    included: [
      {
        title: "Profile review",
        description: "Your profile tuned so prospects who click through see a reason to accept.",
      },
      {
        title: "Targeted Sales Navigator lists",
        description: "Prospects filtered to your ideal customer profile, not a broad scrape.",
      },
      {
        title: "Personal connection notes",
        description: "Each note written for the person receiving it.",
      },
      {
        title: "Follow-ups",
        description: "Short, relevant follow-ups after a connection is accepted.",
      },
      {
        title: "Reply handling",
        description: "Replies answered for you, with warm conversations passed to your team.",
      },
      {
        title: "Weekly report",
        description: "Requests sent, accepted, replies, and leads, every week.",
      },
    ],
    tools: {
      label: "Tools",
      items: ["HeyReach", "Aimfox", "Flow AI"],
      note: "Or fully manual when account safety matters most.",
    },
    process: [
      {
        title: "Review your profile",
        description: "We tune your profile so it supports the outreach before any request goes out.",
      },
      {
        title: "Build the list",
        description: "We build targeted prospect lists in Sales Navigator from your ideal customer profile.",
      },
      {
        title: "Reach out by hand",
        description: "Personal connection notes go out at a safe pace, followed by short follow-ups.",
      },
      {
        title: "Handle replies & report",
        description: "We answer replies, pass warm leads to you, and send a weekly report.",
      },
    ],
    proof: "linkedin",
    pricing: "linkedin-plans",
  },
];

export function getServiceBySlug(slug: string): ServiceDefinition | undefined {
  return SERVICES.find((service) => service.slug === slug);
}
