import {
  type FounderStatsContent,
  combinedProjectsLabel,
  directProjectsLabel,
  formatCount,
  upworkJobSuccessLabel,
  yearsOfExperienceLabel,
} from "@/lib/site-content/founder-stats";

// /track-record copy. No em or en dashes anywhere (see
// tests/lib/agency-copy-no-dashes.test.ts). Every number comes from the
// founder-stats block (years and the combined total are calculated there),
// never typed here. Fiverr is "Level 2 Seller", never "Top Rated".

export function trackRecordHero(stats: FounderStatsContent) {
  return {
    eyebrow: "Track record",
    heading: `${combinedProjectsLabel(stats)} projects completed over ${yearsOfExperienceLabel(stats)} years`,
    subtext:
      "Cold email, lead generation and outreach work for B2B clients, on Upwork, on Fiverr and directly. Both marketplace profiles are public, so every figure here can be checked.",
    stats: [
      { value: combinedProjectsLabel(stats), label: "Projects completed (Upwork, Fiverr and direct clients)" },
      { value: yearsOfExperienceLabel(stats), label: "Years in cold outreach" },
    ],
  } as const;
}

export type PlatformCard = {
  id: "upwork" | "fiverr" | "direct";
  title: string;
  badges: readonly string[];
  stats: readonly { value: string; label: string }[];
  body: string;
  /** The public profile, or null for direct clients (no public profile to link). */
  href: string | null;
  linkLabel: string | null;
};

export function trackRecordPlatforms(stats: FounderStatsContent): readonly PlatformCard[] {
  return [
    {
      id: "upwork",
      title: "Upwork",
      badges: [...(stats.upworkTopRated ? ["Top Rated"] : []), upworkJobSuccessLabel(stats)],
      stats: [
        { value: formatCount(stats.upworkJobs), label: "Jobs" },
        { value: stats.upworkHours, label: "Hours" },
        { value: stats.upworkJobSuccess, label: "Job Success" },
      ],
      body: "Cold email programs, sending infrastructure and lead research for B2B clients, with every job and review on the public profile.",
      href: stats.upworkProfileUrl,
      linkLabel: "View Upwork profile",
    },
    {
      id: "fiverr",
      title: "Fiverr",
      badges: [stats.fiverrLevel, `${stats.fiverrRating}★`],
      stats: [
        { value: formatCount(stats.fiverrCompletedOrders), label: "Completed orders" },
        { value: `${stats.fiverrRating}★`, label: "Rating" },
        { value: formatCount(stats.fiverrReviews), label: "Reviews" },
      ],
      body: "Fixed-scope setups: sending domains and inboxes, deliverability fixes, campaign launches and lead lists.",
      href: stats.fiverrProfileUrl,
      linkLabel: "View Fiverr profile",
    },
    {
      id: "direct",
      title: "Direct clients",
      badges: ["Outside the marketplaces"],
      stats: [{ value: directProjectsLabel(stats), label: "Projects" }],
      body: "Agencies and B2B teams who hired me directly. These are private engagements, so there is no public profile to link.",
      href: null,
      linkLabel: null,
    },
  ];
}

/** What the work covered. Code-only: not part of any content block. */
export const TRACK_RECORD_CATEGORIES = {
  eyebrow: "The work",
  heading: "What those projects covered",
  items: [
    {
      title: "Cold email infrastructure",
      body: "Sending domains, Google Workspace and Microsoft 365 inboxes, SPF, DKIM and DMARC, and warm-up, set up away from the main domain.",
    },
    {
      title: "Deliverability",
      body: "Inbox placement tests, bounce and spam diagnosis, and fixes for domains that stopped landing in the inbox.",
    },
    {
      title: "Campaign management",
      body: "Sequences written, launched and run in Instantly, Smartlead and similar tools, with replies handled and results reported weekly.",
    },
    {
      title: "Lead lists",
      body: "Targeted prospect lists built from Apollo, LinkedIn Sales Navigator and company research, then verified before sending.",
    },
    {
      title: "LinkedIn outreach",
      body: "Connection and message campaigns that run alongside cold email, so prospects hear from you on more than one channel.",
    },
    {
      title: "Full-stack web development",
      body: "React, Next.js and MERN builds: tracking, integrations and the small tools that connect a CRM, a sending platform and lead sources.",
    },
  ],
} as const;

export const TRACK_RECORD_REVIEWS = {
  eyebrow: "Client reviews",
  heading: "What clients wrote",
  subtext: "Reviews copied word for word from Upwork and Fiverr, grouped by platform.",
} as const;

export const TRACK_RECORD_PROFILES = {
  heading: "Check the profiles yourself",
  body: "Both marketplace profiles show the full job history and every review.",
} as const;
