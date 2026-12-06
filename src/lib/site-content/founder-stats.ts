import { z } from "zod";

import { founderStats, founderUpwork } from "@/components/public/founder-stats";

/**
 * The `founder-stats` content block: the founder's Upwork figures. The TS
 * default comes from `src/components/public/founder-stats.ts`; staff can
 * override the values from `/admin/content/founder-stats`.
 *
 * Only the values are editable. The labels are fixed here, because pages
 * look stats up by them and the stats strips show them as written.
 * Client-safe (no server imports), so the admin editor can share the
 * field list and limits.
 */

export const MAX_STAT_VALUE_LENGTH = 20;

/** A short figure such as `276`, `22,000+` or `10+`. */
const statValueSchema = z
  .string()
  .trim()
  .min(1, "Enter a value")
  .max(MAX_STAT_VALUE_LENGTH, `Keep it under ${MAX_STAT_VALUE_LENGTH} characters`)
  .regex(/^\d[\d,.]*\+?$/, "Use a number such as 276, 22,000+ or 10+");

/** A percentage such as `100%`. */
const percentSchema = z
  .string()
  .trim()
  .regex(/^(100|[1-9]?\d)%$/, "Use a percentage from 0% to 100%, such as 100%");

export const founderStatsContentSchema = z.strictObject({
  yearsOfExperience: statValueSchema,
  upworkJobs: statValueSchema,
  upworkHours: statValueSchema,
  upworkJobSuccess: percentSchema,
});

export type FounderStatsContent = z.infer<typeof founderStatsContentSchema>;
export type FounderStatsField = keyof FounderStatsContent;

/** Editor fields, in display order, with the label staff see. */
export const FOUNDER_STATS_FIELDS: readonly { name: FounderStatsField; label: string; hint: string }[] = [
  { name: "yearsOfExperience", label: "Years of outreach experience", hint: "For example 10+" },
  { name: "upworkJobs", label: "Upwork jobs", hint: "Upwork's \"Total jobs\" figure, for example 276" },
  { name: "upworkHours", label: "Upwork hours", hint: "For example 22,000+" },
  { name: "upworkJobSuccess", label: "Upwork Job Success", hint: "For example 100%" },
];

function defaultStat(label: (typeof founderStats)[number]["label"]): string {
  const stat = founderStats.find((entry) => entry.label === label);
  if (!stat) throw new Error(`Missing founder stat: ${label}`);
  return stat.value;
}

/** The TS default: exactly what founder-stats.ts says. */
export const FOUNDER_STATS_DEFAULT: FounderStatsContent = {
  yearsOfExperience: defaultStat("Years of outreach experience"),
  upworkJobs: defaultStat("Upwork jobs"),
  upworkHours: defaultStat("Upwork hours"),
  upworkJobSuccess: founderUpwork.jobSuccess,
};

/** The stats-strip list, same labels and order as `founderStats`. */
export function founderStatsList(stats: FounderStatsContent) {
  return [
    { value: stats.yearsOfExperience, label: "Years of outreach experience" },
    { value: stats.upworkJobs, label: "Upwork jobs" },
    { value: stats.upworkHours, label: "Upwork hours" },
  ] as const;
}

/** "100% Job Success": shown next to every "Top Rated on Upwork". */
export function upworkJobSuccessLabel(stats: FounderStatsContent): string {
  return `${stats.upworkJobSuccess} Job Success`;
}
