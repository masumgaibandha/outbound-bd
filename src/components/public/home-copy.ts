import type { ColdEmailTitledItem } from "@/components/cold-email/cold-email-copy";
import { US_SPORTING_GOODS_CASE_STUDY } from "@/components/public/case-studies-data";
import { RESULTS_FOOTNOTE, VIEW_SCREENSHOT_LABEL } from "@/components/public/result-cards-data";
import { SERVICES } from "@/components/public/services-data";
import {
  type FounderStatsContent,
  combinedProjectsLabel,
  fiverrBadgeLabel,
  founderStatsList,
  upworkJobSuccessLabel,
  upworkStatusLabel,
  yearsOfExperienceLabel,
} from "@/lib/site-content/founder-stats";

// Homepage-only copy. No em or en dashes anywhere (see
// tests/lib/agency-copy-no-dashes.test.ts).

export const HOME_HERO = {
  eyebrow: "Cold email and LinkedIn outreach for B2B teams",
  heading: "Cold email that reaches the inbox and books sales meetings.",
  subtext:
    "I build and run your full outbound system: inboxes, verified leads, copy and reply handling. All tools included.",
  photoCaption: "Abdullah Al Masum, Founder",
} as const;

/**
 * Hero trust line items. Numbers come from the founder-stats block, never
 * restated here. The headline figure is the combined total across Upwork,
 * Fiverr and direct clients; each platform keeps its own wording. The hero
 * keeps each item on one line and wraps whole items, joined with " · ".
 */
export function homeHeroTrustItems(stats: FounderStatsContent): string[] {
  return [
    `${combinedProjectsLabel(stats)} projects completed`,
    upworkStatusLabel(stats),
    upworkJobSuccessLabel(stats),
    fiverrBadgeLabel(stats),
    `${yearsOfExperienceLabel(stats)} years in cold outreach`,
  ];
}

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

// inbox-placement-test-result2.png: 3,907 of 3,975 received = 98.29%.
// Shared with the founder page's stats strip, so the figure lives here once.
export const INBOX_PLACEMENT_VALUE = "98.3%";

/** The one metrics strip directly under the hero. */
export function homeHeroMetrics(stats: FounderStatsContent) {
  const [, projectsCompleted, upworkHours] = founderStatsList(stats);
  return [
    { value: INBOX_PLACEMENT_VALUE, label: "inbox placement" },
    // public/case-studies/campaign_results_clean.png: 42 leads marked positive, Oct 16 to Nov 27.
    { value: "42", label: "interested leads in 6 weeks" },
    // The founder-stats block: combined Upwork + Fiverr + direct projects, and Upwork hours.
    projectsCompleted,
    upworkHours,
  ] as const;
}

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
} as const;

/** The homepage grid shows the four cold email services; LinkedIn lives on /services. */
export const HOME_SERVICES = SERVICES.filter((service) => service.channel === "email");

/**
 * One short, evidence-backed result line per homepage service card, keyed by
 * slug. Read from services-data.ts so /services and the homepage never drift.
 */
export const HOME_SERVICE_RESULTS: Record<string, string> = Object.fromEntries(
  HOME_SERVICES.map((service) => [service.slug, service.resultLine]),
);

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
    caseStudyHref: US_SPORTING_GOODS_CASE_STUDY.href,
    caseStudyLabel: US_SPORTING_GOODS_CASE_STUDY.readLabel,
  },
  // The other four cards are shared with /results (result-cards-data.ts).
  viewScreenshotLabel: VIEW_SCREENSHOT_LABEL,
  footnote: RESULTS_FOOTNOTE,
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
