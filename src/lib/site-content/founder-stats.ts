import { z } from "zod";

import { FOUNDER_STATS_DEFAULTS } from "@/components/public/founder-stats";

/**
 * The `founder-stats` content block: the founder's Upwork, Fiverr and
 * direct-client figures. The TS default comes from
 * `src/components/public/founder-stats.ts`; staff can override the values
 * from `/admin/content/founder-stats`.
 *
 * Two figures are never stored and never typed, only calculated:
 * - years of experience, from `experienceStart` (`yearsOfExperienceLabel`);
 * - the combined project total, Upwork jobs + Fiverr orders + direct
 *   projects rounded down to the nearest 10 (`combinedProjectsLabel`).
 *
 * Older saved documents are still read: the first version of this block
 * stored `upworkJobs` as a string ("276"), had a typed `yearsOfExperience`
 * and none of the Fiverr/direct fields. The string count is converted, the
 * legacy key is dropped and every missing field takes its TS default.
 * Client-safe (no server imports), so the admin editor can share the field
 * list, limits and derived labels.
 */

export const MAX_STAT_VALUE_LENGTH = 20;
export const MAX_COUNT = 100_000;
export const MAX_URL_LENGTH = 200;

/** Keys earlier versions stored that are now derived. Dropped on read. */
const LEGACY_KEYS = ["yearsOfExperience"] as const;

/** "276", "1,234" or 276 become a number; anything else is left for the schema to reject. */
function toCount(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim().replace(/,/g, "");
  return /^\d+$/.test(trimmed) ? Number(trimmed) : value;
}

const countSchema = z.preprocess(
  toCount,
  z
    .number({ error: "Enter a whole number, such as 245" })
    .int("Enter a whole number, such as 245")
    .min(0, "Enter 0 or more")
    .max(MAX_COUNT, `Keep it under ${MAX_COUNT.toLocaleString("en-US")}`),
);

/** A short figure such as `22,000+`. */
const statValueSchema = z
  .string()
  .trim()
  .min(1, "Enter a value")
  .max(MAX_STAT_VALUE_LENGTH, `Keep it under ${MAX_STAT_VALUE_LENGTH} characters`)
  .regex(/^\d[\d,.]*\+?$/, "Use a number such as 22,000+");

/** A percentage such as `100%`. */
const percentSchema = z
  .string()
  .trim()
  .regex(/^(100|[1-9]?\d)%$/, "Use a percentage from 0% to 100%, such as 100%");

/** A star rating from 0 to 5 with one decimal, such as `4.9`. */
const ratingSchema = z
  .string()
  .trim()
  .regex(/^([0-4](\.\d)?|5(\.0)?)$/, "Use a rating from 0 to 5 with one decimal, such as 4.9");

/** Checkbox values ("on") and the strings "true"/"false" become booleans. */
const booleanSchema = z.preprocess((value) => {
  if (value === "on" || value === "true") return true;
  if (value === "false" || value === "off" || value === "") return false;
  return value;
}, z.boolean("Choose yes or no"));

/** YYYY-MM, not in the future. */
const yearMonthSchema = z
  .string()
  .trim()
  .regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/, "Use year and month, such as 2014-10")
  .refine((value) => value <= currentYearMonth(), "The start month can't be in the future");

function profileUrlSchema(domain: string) {
  return z
    .string()
    .trim()
    .max(MAX_URL_LENGTH, `Keep it under ${MAX_URL_LENGTH} characters`)
    .refine((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:" && (url.hostname === domain || url.hostname.endsWith(`.${domain}`));
      } catch {
        return false;
      }
    }, `Use an https link on ${domain}`);
}

const founderStatsObjectSchema = z.strictObject({
  upworkJobs: countSchema,
  upworkHours: statValueSchema,
  upworkJobSuccess: percentSchema,
  upworkTopRated: booleanSchema,
  fiverrCompletedOrders: countSchema,
  fiverrLevel: z.string().trim().min(1, "Enter the seller level").max(40, "Keep it under 40 characters"),
  fiverrRating: ratingSchema,
  fiverrReviews: countSchema,
  directProjects: countSchema,
  experienceStart: yearMonthSchema,
  upworkProfileUrl: profileUrlSchema("upwork.com"),
  fiverrProfileUrl: profileUrlSchema("fiverr.com"),
});

export type FounderStatsContent = z.output<typeof founderStatsObjectSchema>;
export type FounderStatsField = keyof FounderStatsContent;

/** The TS default: exactly what founder-stats.ts says. */
export const FOUNDER_STATS_DEFAULT: FounderStatsContent = { ...FOUNDER_STATS_DEFAULTS };

/** Drops legacy keys and fills every missing field from the default, so older saved documents still parse. */
function withDefaults(value: unknown): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
  const present = Object.fromEntries(
    Object.entries(value).filter(
      ([key, field]) => field !== undefined && !(LEGACY_KEYS as readonly string[]).includes(key),
    ),
  );
  return { ...FOUNDER_STATS_DEFAULT, ...present };
}

export const founderStatsContentSchema = z.preprocess(withDefaults, founderStatsObjectSchema);

/** Every stored field, in schema order. */
export const FOUNDER_STATS_KEYS = Object.keys(founderStatsObjectSchema.shape) as FounderStatsField[];

type FieldKind = "count" | "text" | "checkbox" | "month" | "url";

/** Editor fields, in display order, grouped by platform, with the label staff see. */
export const FOUNDER_STATS_FIELDS: readonly {
  name: FounderStatsField;
  label: string;
  hint: string;
  kind: FieldKind;
  group: "Upwork" | "Fiverr" | "Direct clients and experience";
}[] = [
  { name: "upworkJobs", label: "Upwork jobs", hint: "Upwork's \"Total jobs\" figure, for example 245", kind: "count", group: "Upwork" },
  { name: "upworkHours", label: "Upwork hours", hint: "For example 22,000+", kind: "text", group: "Upwork" },
  { name: "upworkJobSuccess", label: "Upwork Job Success", hint: "For example 100%", kind: "text", group: "Upwork" },
  { name: "upworkTopRated", label: "Top Rated on Upwork", hint: "Shows the Top Rated badge", kind: "checkbox", group: "Upwork" },
  { name: "upworkProfileUrl", label: "Upwork profile link", hint: "An https link on upwork.com", kind: "url", group: "Upwork" },
  { name: "fiverrCompletedOrders", label: "Fiverr completed orders", hint: "For example 128", kind: "count", group: "Fiverr" },
  { name: "fiverrLevel", label: "Fiverr seller level", hint: "For example Level 2 Seller", kind: "text", group: "Fiverr" },
  { name: "fiverrRating", label: "Fiverr rating", hint: "For example 4.9", kind: "text", group: "Fiverr" },
  { name: "fiverrReviews", label: "Fiverr reviews", hint: "Number of reviews, for example 66", kind: "count", group: "Fiverr" },
  { name: "fiverrProfileUrl", label: "Fiverr profile link", hint: "An https link on fiverr.com", kind: "url", group: "Fiverr" },
  { name: "directProjects", label: "Direct client projects", hint: "Shown with a +, for example 50 shows as 50+", kind: "count", group: "Direct clients and experience" },
  { name: "experienceStart", label: "Outreach work started", hint: "Year and month, for example 2014-10. Years of experience is calculated from it", kind: "month", group: "Direct clients and experience" },
];

/** "2026-12": the current month in UTC. */
function currentYearMonth(now: Date = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Whole years from `experienceStart` (YYYY-MM) to `now`. */
export function yearsOfExperience(experienceStart: string, now: Date = new Date()): number {
  const [year, month] = experienceStart.split("-").map(Number);
  if (!year || !month) return 0;
  const months = (now.getUTCFullYear() - year) * 12 + (now.getUTCMonth() + 1 - month);
  return Math.max(0, Math.floor(months / 12));
}

/** "12+": years of experience, calculated, never typed. */
export function yearsOfExperienceLabel(stats: Pick<FounderStatsContent, "experienceStart">, now?: Date): string {
  return `${yearsOfExperience(stats.experienceStart, now)}+`;
}

/** Upwork jobs + Fiverr orders + direct projects, exact. */
export function combinedProjectsTotal(
  stats: Pick<FounderStatsContent, "upworkJobs" | "fiverrCompletedOrders" | "directProjects">,
): number {
  return stats.upworkJobs + stats.fiverrCompletedOrders + stats.directProjects;
}

/** "420+": the combined total rounded down to the nearest 10. Calculated at render, never stored. */
export function combinedProjectsLabel(
  stats: Pick<FounderStatsContent, "upworkJobs" | "fiverrCompletedOrders" | "directProjects">,
): string {
  return `${formatCount(Math.floor(combinedProjectsTotal(stats) / 10) * 10)}+`;
}

/** 1234 becomes "1,234". */
export function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

/** "50+". */
export function directProjectsLabel(stats: Pick<FounderStatsContent, "directProjects">): string {
  return `${formatCount(stats.directProjects)}+`;
}

/** "100% Job Success": shown next to every "Top Rated on Upwork". */
export function upworkJobSuccessLabel(stats: Pick<FounderStatsContent, "upworkJobSuccess">): string {
  return `${stats.upworkJobSuccess} Job Success`;
}

/** "Top Rated on Upwork", or plain "Upwork" when the Top Rated box is cleared. */
export function upworkStatusLabel(stats: Pick<FounderStatsContent, "upworkTopRated">): string {
  return stats.upworkTopRated ? "Top Rated on Upwork" : "Upwork";
}

/** "Fiverr Level 2 Seller · 4.9★": the Fiverr badge and trust-line wording. */
export function fiverrBadgeLabel(stats: Pick<FounderStatsContent, "fiverrLevel" | "fiverrRating">): string {
  return `Fiverr ${fiverrSummaryLabel(stats)}`;
}

/** "Level 2 Seller · 4.9★": how Fiverr is described everywhere. Never "Top Rated". */
export function fiverrSummaryLabel(stats: Pick<FounderStatsContent, "fiverrLevel" | "fiverrRating">): string {
  return `${stats.fiverrLevel} · ${stats.fiverrRating}★`;
}

/** The label under the combined total wherever it stands alone as a stat. */
export const PROJECTS_COMPLETED_LABEL = "Projects completed (Upwork, Fiverr and direct clients)";

/** The headline stats strip: years, combined projects, Upwork hours. */
export function founderStatsList(stats: FounderStatsContent, now?: Date) {
  return [
    { value: yearsOfExperienceLabel(stats, now), label: "Years of outreach experience" },
    { value: combinedProjectsLabel(stats), label: PROJECTS_COMPLETED_LABEL },
    { value: stats.upworkHours, label: "Upwork hours" },
  ] as const;
}
