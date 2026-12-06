/**
 * Single source of truth for every founder/credibility statistic shown
 * anywhere on the site (homepage credibility strip, founder page). Update
 * the numbers here once and every surface stays consistent — never restate
 * a figure inline in a component.
 *
 * These are the TS defaults of the `founder-stats` content block. Staff can
 * override the values from /admin/content/founder-stats (stored in
 * MongoDB); pages read the live values with
 * `getSiteContent("founder-stats")` and fall back to these. See
 * src/lib/site-content/.
 *
 * VERIFIED 2026-09-01 against the founder's public Upwork profile; jobs count
 * updated to 276 on 2026-11-30
 * (https://www.upwork.com/freelancers/~01a5eccfaf40a8a065?viewMode=1):
 * Top Rated badge, 276 total jobs, 22,000+ total hours. "276 Total jobs" is
 * Upwork's own field label — kept as "Upwork jobs" here, not reworded to
 * "completed projects".
 *
 * Deliberately NOT shown:
 * - Earnings: Upwork does not publicly expose a total-earnings figure on
 *   the profile, so one can't be verified. Do not add a number, and do not
 *   show placeholder/"awaiting confirmation" text to visitors — just omit
 *   the stat entirely until the founder supplies a real, confirmed figure.
 *
 * Job Success Score: excluded while it was 91%; added on 2026-12-06 at the
 * founder's explicit request once the profile reached 100%. It lives in
 * `founderUpwork` below, not in `founderStats`, so the stats strips keep
 * their existing figures; it is shown next to every "Top Rated on Upwork".
 */
export const founderStats = [
  { value: "10+", label: "Years of outreach experience" },
  { value: "276", label: "Upwork jobs" },
  { value: "22,000+", label: "Upwork hours" },
] as const;

/** Upwork profile facts shown beside the Top Rated badge, not in the stats strips. */
export const founderUpwork = {
  jobSuccess: "100%",
} as const;

export const founderStatsQualifier =
  "Figures are from the founder's individual Upwork track record, verified against the live profile.";
