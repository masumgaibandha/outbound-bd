import type { ColdEmailTitledItem } from "@/components/cold-email/cold-email-copy";
import { founderStats } from "@/components/public/founder-stats";

// Homepage-only copy. No em or en dashes anywhere (see
// tests/lib/agency-copy-no-dashes.test.ts).

function founderStat(label: (typeof founderStats)[number]["label"]): string {
  const stat = founderStats.find((entry) => entry.label === label);
  if (!stat) throw new Error(`Missing founder stat: ${label}`);
  return stat.value;
}

export const HOME_HERO = {
  eyebrow: "Cold email and LinkedIn outreach for B2B teams",
  heading: "Cold email that reaches the inbox and books sales meetings.",
  subtext:
    "I build and run your full outbound system: inboxes, verified leads, copy and reply handling. All tools included.",
  // Numbers come from founder-stats.ts, never restated here.
  trustLine: `Top Rated on Upwork · ${founderStat("Upwork jobs")} jobs · ${founderStat("Years of outreach experience")} years in cold outreach`,
  photoCaption: "Abdullah Al Masum, Founder",
} as const;

/** Smooth-scrolls to the Results section on the same page. */
export const HOME_HERO_SECONDARY_CTA = {
  targetId: "results",
  label: "See results",
} as const;

// A shorter take on the /cold-email "Why most cold email fails" section,
// written for the homepage rather than copied from it.
export const HOME_WHY_FAILS = {
  eyebrow: "Why cold email fails",
  heading: "Most campaigns fail before anyone reads the offer",
  subtext: "It is rarely the product. It is usually one of these six things.",
  items: [
    {
      title: "Unverified lists",
      body: "Invalid and risky addresses bounce, and bounces burn a sending domain fast. We verify every list before the first email goes out.",
    },
    {
      title: "Loose targeting",
      body: "Emailing everyone with the right job title wastes volume on people who will never buy. Tight targeting means fewer sends and more replies.",
    },
    {
      title: "Generic messaging",
      body: "Templated emails read like templates. Every sequence is written for one audience and tested in several variants.",
    },
    {
      title: "Weak domain and inbox setup",
      body: "Sending from your main domain, or without SPF, DKIM and DMARC, puts your company email at risk. Outreach runs on separate, authenticated domains.",
    },
    {
      title: "Careless sending",
      body: "Too much volume per inbox and no ongoing warm-up teach providers to filter you. We cap volume and spread it across warmed inboxes.",
    },
    {
      title: "Nobody watching",
      body: "Deliverability drifts quietly. We track bounces, replies and inbox placement continuously and fix problems before a domain burns.",
    },
  ] satisfies readonly ColdEmailTitledItem[],
} as const;

export const HOME_PRICING = {
  eyebrow: "Pricing",
  heading: "Transparent starting prices",
  /** Reads the starting price from the catalog, never a hardcoded figure. */
  startingLine: (price: string) => `Managed programs from ${price} a month.`,
  ctaLabel: "See full pricing",
  ctaHref: "/pricing",
} as const;

// ---------------------------------------------------------------------------
// Homepage redesign. Every number below is taken from an existing evidence
// screenshot (src/assets/results/, public/case-studies/) or the founder's
// verified Upwork figures (founder-stats.ts). Never add a figure here that
// can't be traced back to one of those sources.
// ---------------------------------------------------------------------------

/** The one metrics strip directly under the hero. */
export const HOME_HERO_METRICS = [
  // inbox-placement-test-result2.png: 3,907 of 3,975 received = 98.29%.
  { value: "98.3%", label: "inbox placement" },
  // public/case-studies/campaign_results_clean.png: 42 leads marked positive, Oct 16 to Nov 27.
  { value: "42", label: "interested leads in 6 weeks" },
  // founder-stats.ts (verified Upwork profile).
  { value: founderStat("Upwork jobs"), label: "Upwork jobs" },
  { value: founderStat("Upwork hours"), label: "Upwork hours" },
] as const;

/**
 * Proof bar under the hero. Logo files in public/logos/tools/ come from
 * each company's own site or brand kit (see the comment per entry). `mono`
 * is the same file recoloured to a single Ink fill (white details kept),
 * shown by default so every logo matches; `src` (original colours) fades
 * in on hover. A tool with `logo: null` has no official file we may use,
 * so it shows as a text wordmark instead. `width`/`height` are the
 * file's intrinsic size.
 */
export const HOME_PROOF_BAR = {
  label: "Tools I run campaigns on",
  tools: [
    // Header logo served by instantly.ai (no public brand kit).
    { name: "Instantly", logo: { src: "/logos/tools/instantly.svg", mono: "/logos/tools/instantly-mono.svg", width: 123, height: 28 } },
    // Logo served by smartlead.ai (no public brand kit).
    { name: "Smartlead", logo: { src: "/logos/tools/smartlead.svg", mono: "/logos/tools/smartlead-mono.svg", width: 185, height: 30 } },
    // reachinbox.ai only serves its icon, not a full logo.
    { name: "ReachInbox", logo: null },
    // Header wordmark served by apollo.io (no public brand kit).
    { name: "Apollo", logo: { src: "/logos/tools/apollo.svg", mono: "/logos/tools/apollo-mono.svg", width: 152, height: 40 } },
    // Google's Workspace kit is licensed for internal communications only.
    { name: "Google Workspace", logo: null },
    // Microsoft requires a license to use its logos.
    { name: "Microsoft 365", logo: null },
    // HeyReach's own "Download brand assets" kit (Logo-Primary-Dark).
    { name: "HeyReach", logo: { src: "/logos/tools/heyreach.svg", mono: "/logos/tools/heyreach-mono.svg", width: 813, height: 155 } },
  ],
  badges: {
    upwork: "Top Rated on Upwork",
    fiverr: "Fiverr",
  },
} as const;

/** One short, evidence-backed result line per service card, keyed by slug. */
export const HOME_SERVICE_RESULTS: Record<string, string> = {
  "cold-email-outreach": "42 interested leads in 6 weeks for a US sporting goods brand",
  "lead-generation": "4,800 coaches reached in a single campaign",
  "email-infrastructure": "42 of 42 warm-up emails landed in the inbox",
  "email-deliverability": "98.29% inbox placement in a 3,975 email test",
};

export const HOME_RESULTS = {
  eyebrow: "Results",
  heading: "Real results from real campaigns",
  description:
    "Selected numbers from campaigns Abdullah Al Masum has run, rebuilt from the original platform screenshots.",
  featured: {
    tag: "US sporting goods brand · Cold email",
    value: "42",
    label: "interested leads in 6 weeks",
    // Same screenshot: date filter Oct 16 to Nov 27, "Positive reply rate" 36.5% (42 of 115 replies).
    summary:
      "Cold email to coaches, Oct 16 to Nov 27. 36.5% of all replies became interested leads.",
    stats: [
      { value: "4,800", label: "Coaches reached" },
      { value: "115", label: "Replies" },
      { value: "2.4%", label: "Reply rate" },
    ],
    // TODO: set caseStudyPublished to true once the page at caseStudyHref
    // exists. Until then the "Read the case study" link stays hidden, so the
    // homepage never links (or prefetches) a 404.
    caseStudyPublished: false,
    caseStudyHref: "/case-studies/us-sporting-goods-cold-email",
    caseStudyLabel: "Read the case study",
  },
  inboxPlacement: {
    tag: "Inbox placement test · Instantly",
    value: "98.29%",
    label: "landed in the inbox",
    detail: "3,907 of 3,975 received test emails",
    // Per-provider rows from inbox-placement-test-result2.png.
    rows: [
      { sender: "Google", recipient: "Google", inbox: "100%" },
      { sender: "Google", recipient: "Microsoft", inbox: "97.36%" },
      { sender: "Google", recipient: "Other", inbox: "100%" },
      { sender: "Microsoft", recipient: "Google", inbox: "100%" },
      { sender: "Microsoft", recipient: "Microsoft", inbox: "95.8%" },
      { sender: "Microsoft", recipient: "Other", inbox: "100%" },
    ],
  },
  warmup: {
    tag: "Sender warm-up · Smartlead",
    inbox: 42,
    total: 42,
    spam: 0,
  },
  campaignScale: {
    tag: "Campaign at scale · Instantly",
    stats: [
      { value: "127,149", label: "sequences started" },
      { value: "140", label: "opportunities" },
    ],
  },
  campaignSteady: {
    tag: "Campaign performance · Instantly",
    stats: [
      { value: "5.6K", label: "sent" },
      { value: "2.7%", label: "reply rate" },
      { value: "25", label: "opportunities" },
    ],
  },
  viewScreenshotLabel: "View original screenshot",
  footnote:
    "Real client results. Results vary by offer and market. Platform dollar values hidden because they are not verified revenue.",
  allResultsHref: "/results",
  allResultsLabel: "See all results",
} as const;

export const HOME_TESTIMONIALS = {
  eyebrow: "Client feedback",
  heading: "What clients say",
  subtext: "Real reviews from Upwork and Fiverr, copied word for word.",
  // The three reviews whose 5-star rating is confirmed in the source
  // screenshots (see `rating` in testimonials-data.ts).
  ids: ["upwork-cold-email-campaigns", "fiverr-repeat-client", "upwork-sixth-project"],
} as const;

export const HOME_FINAL_CTA = {
  heading: "Ready for a steady flow of sales conversations?",
} as const;
