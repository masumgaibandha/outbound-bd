import campaignResultsClean from "../../../public/case-studies/campaign_results_clean.png";
import fullYearResultsClean from "../../../public/case-studies/full_year_results_clean.png";
import caseStudyThumbnail from "../../../public/case-studies/case-study-thumbnail.png";
import type { CampaignEvidenceItem } from "@/components/public/campaign-evidence-data";

// Case study copy. No em or en dashes anywhere (see
// tests/lib/agency-copy-no-dashes.test.ts).
//
// Every number below comes from the two Instantly screenshots in
// public/case-studies/ or from figures the founder supplied for this case
// study. The client's name stays private: never add it here. Never add a
// figure, quote or client name that can't be traced back to those sources.

export type CaseStudyStat = { value: string; label: string };

/**
 * The original screenshot behind the 6-week campaign figures
 * (date filter Oct 16 to Nov 27). Shared by the case-study page and the
 * homepage's featured Results card, so both open the same lightbox item.
 */
export const CAMPAIGN_RESULTS_EVIDENCE: CampaignEvidenceItem = {
  id: "case-study-us-sporting-goods",
  src: campaignResultsClean,
  alt: "Instantly campaign report for Oct 16 to Nov 27 showing 4.8K sequences started, 12.6K emails sent, a 2.4% reply rate from 115 replies, and 42 opportunities",
  platform: "Instantly",
  category: "campaign-performance",
  caption:
    "US sporting goods brand: 4.8K coaches reached between Oct 16 and Nov 27, 115 replies (2.4% reply rate), and 42 leads marked as interested.",
};

/** The full-program screenshot (date filter Feb 1 to Nov 29). */
export const FULL_PROGRAM_EVIDENCE: CampaignEvidenceItem = {
  id: "case-study-us-sporting-goods-full-program",
  src: fullYearResultsClean,
  alt: "Instantly outreach analytics for Feb 1 to Nov 29 showing 1.3M emails sent, 1.1M sequences started, and 2K opportunities",
  platform: "Instantly",
  category: "campaign-performance",
  caption:
    "US sporting goods brand, full program from Feb to Nov 2026: 1.3M emails sent and 2K leads marked as interested.",
};

export const US_SPORTING_GOODS_CASE_STUDY = {
  slug: "us-sporting-goods-cold-email",
  href: "/case-studies/us-sporting-goods-cold-email",
  metaTitle: "Case Study: 42 Interested Leads from US High School Coaches",
  metaDescription:
    "How Abdullah Al Masum fixed email delivery to Microsoft inboxes and rebuilt the lead list for a US sporting goods brand: 42 interested leads from 4,800 coaches in 6 weeks.",
  /** ISO date the case study was first published, for Article JSON-LD. */
  datePublished: "2026-12-01",
  thumbnail: caseStudyThumbnail,
  thumbnailAlt:
    "US sporting goods brand, cold email: 42 interested leads in 6 weeks, 4,800 coaches reached, 115 replies, 2.4% reply rate",
  cardTag: "US sporting goods brand · Cold email",
  /** The three key stats shown on the /case-studies index card. */
  cardStats: [
    { value: "4,800", label: "Coaches reached" },
    { value: "2.4%", label: "Reply rate" },
    { value: "42", label: "Interested leads" },
  ] satisfies readonly CaseStudyStat[],
  readLabel: "Read the case study",

  hero: {
    eyebrow: "Case study",
    heading: "42 interested leads from 4,800 US high school coaches in 6 weeks",
    subheading:
      "How I fixed email delivery and rebuilt the lead list for a US sporting goods brand.",
    tags: ["Cold email", "LinkedIn", "Deliverability"],
  },

  snapshot: [
    { label: "Industry", value: "Sporting goods" },
    { label: "Market", value: "United States" },
    { label: "Audience", value: "High school coaches" },
    { label: "Period", value: "Feb to Nov 2026" },
  ],

  challenge: {
    heading: "The challenge",
    body: "The brand sells to high school coaches. Its emails went out from Google inboxes and had stopped reaching coaches who use Microsoft email. The old lead list was also weak.",
  },

  steps: {
    heading: "What I did",
    items: [
      "Built and warmed up 300 inboxes",
      "Fixed email routing in Instantly so emails reached Microsoft inboxes",
      "Sourced a new coach list with job title and school name",
      "Ran LinkedIn outreach by hand, each note written personally",
    ],
  },

  results: {
    heading: "Results",
    campaign: {
      tag: "One campaign · First 6 weeks",
      period: "Oct 16 to Nov 27, 2026",
      value: "42",
      label: "interested leads",
      stats: [
        { value: "4,800", label: "Coaches reached" },
        { value: "115", label: "Replies" },
        { value: "2.4%", label: "Reply rate" },
      ] satisfies readonly CaseStudyStat[],
      note: "36.5% of replies became interested leads.",
    },
    fullProgram: {
      tag: "Full program",
      period: "Feb to Nov 2026",
      stats: [
        { value: "1.3M", label: "Emails sent" },
        { value: "2,000", label: "Interested leads" },
      ] satisfies readonly CaseStudyStat[],
      multiplier: {
        value: "26x",
        label: "more leads per email from the new list compared with the old one",
      },
    },
    linkedin: {
      tag: "LinkedIn",
      period: "Outreach by hand",
      requests: 709,
      accepted: 167,
      acceptedRate: "24%",
      leads: 29,
    },
    screenshotsHeading: "The original platform screenshots",
    viewScreenshotLabel: "View full screenshot",
    screenshots: [
      { evidence: CAMPAIGN_RESULTS_EVIDENCE, title: "One campaign, Oct 16 to Nov 27" },
      { evidence: FULL_PROGRAM_EVIDENCE, title: "Full program, Feb 1 to Nov 29" },
    ],
  },

  finalCta: {
    heading: "Want results like this for your business?",
  },
} as const;

export type CaseStudy = typeof US_SPORTING_GOODS_CASE_STUDY;

/** Every published case study, newest first. Drives /case-studies and the sitemap. */
export const CASE_STUDIES: readonly CaseStudy[] = [US_SPORTING_GOODS_CASE_STUDY];
