import { FIVERR_PROFILE_URL, UPWORK_PROFILE_URL } from "@/components/public/site-config";

/**
 * Single source of truth for every founder/credibility statistic shown
 * anywhere on the site (hero trust lines, stats strips, founder pages,
 * /track-record, the masterclass page). Update the numbers here once and
 * every surface stays consistent: never restate a figure inline in a
 * component.
 *
 * These are the TS defaults of the `founder-stats` content block. Staff can
 * override the values from /admin/content/founder-stats (stored in
 * MongoDB); pages read the live values with
 * `getSiteContent("founder-stats")` and fall back to these. See
 * src/lib/site-content/founder-stats.ts, which also derives the two
 * figures that are never stored:
 * - years of experience, calculated from `experienceStart`;
 * - the combined project total (Upwork jobs + Fiverr orders + direct
 *   projects, rounded down to the nearest 10, shown with "+").
 *
 * Figures supplied by the founder on 2026-12-07:
 * - Upwork (https://www.upwork.com/freelancers/~01a5eccfaf40a8a065?viewMode=1):
 *   Top Rated, 245 jobs, 22,000+ hours, 100% Job Success.
 * - Fiverr (https://www.fiverr.com/expertlead): Level 2 Seller, 128
 *   completed orders, 4.9 rating from 66 reviews. Fiverr is never called
 *   "Top Rated".
 * - 50+ direct-client projects outside both marketplaces.
 * - Outreach work since October 2014.
 *
 * Deliberately NOT shown:
 * - Earnings: Upwork does not publicly expose a total-earnings figure on
 *   the profile, so one can't be verified. Do not add a number, and do not
 *   show placeholder/"awaiting confirmation" text to visitors; just omit
 *   the stat entirely until the founder supplies a real, confirmed figure.
 *   (The masterclass page's "$100K+" is a separate, founder-approved
 *   claim backed by its own profile screenshot.)
 */
export const FOUNDER_STATS_DEFAULTS = {
  upworkJobs: 245,
  upworkHours: "22,000+",
  upworkJobSuccess: "100%",
  upworkTopRated: true,
  fiverrCompletedOrders: 128,
  fiverrLevel: "Level 2 Seller",
  fiverrRating: "4.9",
  fiverrReviews: 66,
  directProjects: 50,
  /** Year and month outreach work started (YYYY-MM). Years of experience is calculated from it. */
  experienceStart: "2014-10",
  upworkProfileUrl: UPWORK_PROFILE_URL,
  fiverrProfileUrl: FIVERR_PROFILE_URL,
} as const;

export const founderStatsQualifier =
  "Figures are from the founder's own Upwork and Fiverr profiles and direct client work.";
