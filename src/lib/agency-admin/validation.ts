import { z } from "zod";

import { CHANNEL_VALUES, LEAD_TAG_VALUES, MANUAL_CHANNEL_VALUES, SOURCE_VALUES, STATUS_VALUES } from "@/lib/agency-admin/labels";
import { normalizeWebsite } from "@/lib/normalize-website";
import { isValidDateOnly } from "@/lib/agency-admin/timezone";

/**
 * Every value here is untrusted request input — a URL query param, a Server
 * Action argument, or a route-handler search param — so every one of these
 * is validated with zod before it ever reaches a MongoDB query, never
 * trusted as a pre-shaped filter/sort/regex.
 */

const dateOnlySchema = z
  .string()
  .trim()
  .refine(isValidDateOnly, "Enter a valid date (YYYY-MM-DD)");

export const leadStatusValueSchema = z.enum(STATUS_VALUES as [string, ...string[]]);

export const leadSourceValueSchema = z.enum(SOURCE_VALUES as [string, ...string[]]);

export const leadChannelValueSchema = z.enum(CHANNEL_VALUES as [string, ...string[]]);

export const leadTagValueSchema = z.enum(LEAD_TAG_VALUES as [string, ...string[]]);

/** "overdue": due before today; "today": due today or earlier; "week": due within 7 days (overdue included); "none": no follow-up planned. Closed leads never count as due. */
export const FOLLOW_UP_FILTER_VALUES = ["overdue", "today", "week", "none"] as const;
export type FollowUpFilter = (typeof FOLLOW_UP_FILTER_VALUES)[number];

export const LEAD_SORT_VALUES = ["newest", "follow-up", "updated"] as const;
export type LeadSort = (typeof LEAD_SORT_VALUES)[number];

/**
 * The saved views on `/admin/leads`, shown as tabs: open (not Won/Lost),
 * due (open, follow-up today or earlier), new, won, lost and all.
 */
export const LEAD_VIEW_VALUES = ["open", "due", "new", "won", "lost", "all"] as const;
export type LeadView = (typeof LEAD_VIEW_VALUES)[number];

const MAX_SEARCH_LENGTH = 200;

export const leadFiltersSchema = z.object({
  view: z.enum(LEAD_VIEW_VALUES).optional(),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  status: leadStatusValueSchema.optional(),
  source: leadSourceValueSchema.optional(),
  channel: leadChannelValueSchema.optional(),
  tag: leadTagValueSchema.optional(),
  followUp: z.enum(FOLLOW_UP_FILTER_VALUES).optional(),
  sort: z.enum(LEAD_SORT_VALUES).optional(),
  q: z.string().trim().max(MAX_SEARCH_LENGTH, "Search is too long").optional(),
});

export type LeadFiltersInput = z.infer<typeof leadFiltersSchema>;

export type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * Reads filter values out of a page's `searchParams` (or a route handler's
 * `URL.searchParams`), silently dropping any single field that fails
 * validation rather than rejecting the whole filter set — a malformed `to`
 * date shouldn't also throw away a perfectly valid `status` filter. Used by
 * the leads list page, the dashboard, and the CSV export route, so all
 * three parse "the current filters" identically.
 */
export function parseLeadFilters(searchParams: RawSearchParams): LeadFiltersInput {
  const pick = (key: string): string | undefined => {
    const value = searchParams[key];
    const single = Array.isArray(value) ? value[0] : value;
    const trimmed = single?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : undefined;
  };

  const filters: LeadFiltersInput = {};

  const view = pick("view");
  if (view && (LEAD_VIEW_VALUES as readonly string[]).includes(view)) filters.view = view as LeadView;

  const from = pick("from");
  if (from && isValidDateOnly(from)) filters.from = from;

  const to = pick("to");
  if (to && isValidDateOnly(to)) filters.to = to;

  const status = pick("status");
  if (status && leadStatusValueSchema.safeParse(status).success) {
    filters.status = status as LeadFiltersInput["status"];
  }

  const source = pick("source");
  if (source && leadSourceValueSchema.safeParse(source).success) {
    filters.source = source as LeadFiltersInput["source"];
  }

  const channel = pick("channel");
  if (channel && leadChannelValueSchema.safeParse(channel).success) {
    filters.channel = channel as LeadFiltersInput["channel"];
  }

  const tag = pick("tag");
  if (tag && leadTagValueSchema.safeParse(tag).success) filters.tag = tag;

  const followUp = pick("followUp");
  if (followUp && (FOLLOW_UP_FILTER_VALUES as readonly string[]).includes(followUp)) {
    filters.followUp = followUp as FollowUpFilter;
  }

  const sort = pick("sort");
  if (sort && (LEAD_SORT_VALUES as readonly string[]).includes(sort)) {
    filters.sort = sort as LeadSort;
  }

  const q = pick("q");
  if (q && q.length <= MAX_SEARCH_LENGTH) filters.q = q;

  return filters;
}

const MAX_PAGE = 100_000;

/** `raw` is untrusted request input — always returns a finite integer `>= 1`, same clamp contract as `masterclass/pagination.ts`'s `parsePageParam`. */
export function parseLeadsPageParam(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = Number.parseInt(value ?? "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, MAX_PAGE);
}

export const LEADS_PAGE_SIZE = 25;

const MONGO_OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const leadIdSchema = z.string().regex(MONGO_OBJECT_ID_PATTERN, "Invalid lead id");

/** The most leads one bulk action (a stage change or a CSV of the selection) may touch. A page holds 25. */
export const MAX_BULK_LEADS = 100;

/** A selection from a bulk action: 1 to `MAX_BULK_LEADS` valid lead ids, duplicates removed. */
export const leadIdListSchema = z
  .array(leadIdSchema)
  .min(1, "Select at least one lead.")
  .max(MAX_BULK_LEADS, `Select at most ${MAX_BULK_LEADS} leads.`)
  .transform((ids) => [...new Set(ids)]);

const MAX_NOTE_LENGTH = 2000;

export const leadNoteTextSchema = z
  .string()
  .trim()
  .min(1, "Note can't be empty")
  .max(MAX_NOTE_LENGTH, "Note is too long (2000 characters max)");

/* ---------------------------------------------------------------------- */
/* CRM forms (Phase 1): add a lead, edit its details, set a follow-up.    */
/* ---------------------------------------------------------------------- */

export const MAX_NAME_LENGTH = 120;
export const MAX_COMPANY_LENGTH = 160;
export const MAX_WEBSITE_LENGTH = 300;

/** Empty string (and absent) -> `undefined`, so optional text fields never store "". */
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .optional()
    .transform((value) => (value ? value : undefined));

export const leadEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address").max(254, "Email is too long"));

/** Optional website: adds `https://` when missing, then must parse as an http(s) URL with a dotted host. */
export const optionalWebsiteSchema = z
  .string()
  .trim()
  .max(MAX_WEBSITE_LENGTH, "Website is too long")
  .optional()
  .transform((value) => (value ? normalizeWebsite(value) : undefined))
  .refine((value) => {
    if (value === undefined) return true;
    try {
      const url = new URL(value);
      return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
    } catch {
      return false;
    }
  }, "Enter a valid website, such as acme.com");

/** `YYYY-MM-DD` or empty (no follow-up). */
export const optionalFollowUpDateSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => value === undefined || isValidDateOnly(value), "Enter a valid date");

export const leadDetailsSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(MAX_NAME_LENGTH, "Name is too long"),
  email: leadEmailSchema,
  company: optionalText(MAX_COMPANY_LENGTH, "Company is too long"),
  website: optionalWebsiteSchema,
  channel: leadChannelValueSchema,
});

export type LeadDetailsInput = z.infer<typeof leadDetailsSchema>;

export const newLeadSchema = leadDetailsSchema.extend({
  channel: z.enum(MANUAL_CHANNEL_VALUES as [string, ...string[]], "Choose where this lead came from"),
  status: leadStatusValueSchema,
  nextFollowUp: optionalFollowUpDateSchema,
  note: optionalText(MAX_NOTE_LENGTH, "Note is too long (2000 characters max)"),
});

export type NewLeadInput = z.infer<typeof newLeadSchema>;

/** First message per field, for showing errors beside inputs. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
}
