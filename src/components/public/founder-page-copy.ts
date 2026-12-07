import { INBOX_PLACEMENT_VALUE } from "@/components/public/home-copy";
import { LINKEDIN_PROFILE_URL } from "@/components/public/site-config";
import {
  type FounderStatsContent,
  combinedProjectsLabel,
  formatCount,
  founderStatsList,
  upworkJobSuccessLabel,
  yearsOfExperienceLabel,
} from "@/lib/site-content/founder-stats";

// /about/founder copy, first person. No em or en dashes anywhere (see
// tests/lib/agency-copy-no-dashes.test.ts). Numbers are never typed here:
// they come from the founder-stats block (Upwork, Fiverr and direct-client
// figures; TS default in founder-stats.ts) and home-copy.ts (evidence
// screenshots). Fiverr is "Level 2 Seller", never "Top Rated".

export function founderStory(stats: FounderStatsContent) {
  return {
    eyebrow: "My story",
    heading: "Over a decade in cold outreach",
    paragraphs: [
      `I have spent ${yearsOfExperienceLabel(stats)} years in B2B lead generation and cold email outreach: prospect research, email infrastructure, deliverability, copywriting, campaign management and reply handling. Outbound BD runs all of it as one connected program, not pieces handed off to separate freelancers or tools.`,
      "I also spent 15+ years managing education programs with international organizations, including Plan International and RTI International. That work taught me to plan carefully, measure everything and report honestly. I run every client campaign the same way.",
      `I have completed ${combinedProjectsLabel(stats)} projects across Upwork, Fiverr and direct clients. I am ${stats.upworkTopRated ? `Top Rated on Upwork (${upworkJobSuccessLabel(stats)})` : `on Upwork with ${upworkJobSuccessLabel(stats)}`} and a ${stats.fiverrLevel} on Fiverr (${stats.fiverrRating}★ from ${formatCount(stats.fiverrReviews)} reviews), so my track record and client reviews are public and easy to check.`,
      "I work from Bangladesh with clients in the US, UK, Europe and Australia. Calls are scheduled in your time zone, not mine.",
    ],
  } as const;
}

/** Founder stats strip: years, combined projects and Upwork hours, plus inbox placement. */
export function founderPageStats(stats: FounderStatsContent) {
  return [...founderStatsList(stats), { value: INBOX_PLACEMENT_VALUE, label: "Inbox placement" }] as const;
}

export const FOUNDER_HOW_I_WORK = {
  eyebrow: "How I work",
  heading: "Three rules on every account",
  items: [
    {
      title: "I run every campaign myself",
      body: "No account managers and no junior handoffs. The person on your call is the person who builds the lists, writes the emails and handles the replies.",
    },
    {
      title: "Infrastructure first, then copy",
      body: "Domains, inboxes, SPF, DKIM, DMARC and warm-up are set up and tested before the first campaign email goes out. Good copy cannot rescue mail that lands in spam.",
    },
    {
      title: "Honest weekly reporting",
      body: "Every week you get sends, replies, interested leads and what I am changing next, in plain English. If something is not working, you hear it from me first.",
    },
  ],
} as const;

export const FOUNDER_TECHNICAL = {
  eyebrow: "Technical background",
  heading: "Why the technical side matters",
  body: "I am also a full-stack developer. When a sending setup breaks, tracking stops recording or two tools need to talk to each other, I build or fix it myself instead of waiting on a separate developer.",
  stackLabel: "Stack",
  stack: ["React", "Next.js", "MERN"],
  builds: [
    { title: "Sending setups", body: "Domains, DNS records and inbox configuration, built and debugged directly." },
    { title: "Tracking", body: "Reply and lead tracking set up so the numbers in your report are right." },
    { title: "Integrations", body: "Your CRM, sending platform and lead sources connected without manual copying." },
  ],
} as const;

export const FOUNDER_PROOF = {
  eyebrow: "Proof",
  heading: "Real campaigns, real reviews",
  description: "A full client campaign rebuilt from the original screenshots, and reviews copied word for word.",
  resultsLabel: "See all results",
  testimonialsLabel: "Read all testimonials",
} as const;

export function founderProfiles(stats: FounderStatsContent) {
  return {
    eyebrow: "Profiles",
    heading: "Check my work for yourself",
    items: [
      {
        platform: "LinkedIn",
        href: LINKEDIN_PROFILE_URL,
        body: "My professional background and a direct way to reach me.",
      },
      {
        platform: "Upwork",
        href: stats.upworkProfileUrl,
        body: `${stats.upworkTopRated ? "Top Rated profile" : "Profile"} with ${upworkJobSuccessLabel(stats)}, ${formatCount(stats.upworkJobs)} jobs and client reviews.`,
      },
      {
        platform: "Fiverr",
        href: stats.fiverrProfileUrl,
        body: `${stats.fiverrLevel} with ${formatCount(stats.fiverrCompletedOrders)} completed orders, rated ${stats.fiverrRating}★ from ${formatCount(stats.fiverrReviews)} reviews.`,
      },
    ],
    linkLabel: "View profile",
  } as const;
}
