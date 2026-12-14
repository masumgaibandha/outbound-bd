import type { z } from "zod";

import { FOUNDER_STATS_DEFAULT, founderStatsContentSchema } from "@/lib/site-content/founder-stats";
import { SERVICES } from "@/components/public/services-data";
import { INFRASTRUCTURE_DEFAULT, infrastructureContentSchema } from "@/lib/site-content/infrastructure";
import { PRICING_DEFAULT, pricingContentSchema } from "@/lib/site-content/pricing";
import { TESTIMONIALS_DEFAULT, testimonialsContentSchema } from "@/lib/site-content/testimonials";

/**
 * Every content block staff can edit from `/admin/content`. Each entry
 * names its Zod schema (checked on every save and every read), its TS
 * default (shown whenever there is no saved document, or the saved one
 * fails the schema, or the database can't be read), and the public pages
 * that show it, which a save refreshes.
 *
 * Client-safe (no server imports). To add a block: add an entry here, read
 * it with `getSiteContent()` in the pages listed in `paths`, and add an
 * editor under `/admin/content/<key>`.
 */
export interface SiteContentEntry<S extends z.ZodType> {
  title: string;
  description: string;
  schema: S;
  defaults: z.infer<S>;
  /** Public paths that show this block. Saving or resetting it revalidates each one. */
  paths: readonly string[];
}

function defineEntry<S extends z.ZodType>(entry: SiteContentEntry<S>): SiteContentEntry<S> {
  return entry;
}

export const SITE_CONTENT_REGISTRY = {
  "founder-stats": defineEntry({
    title: "Founder stats",
    description:
      "Upwork, Fiverr and direct-client figures, profile links and the outreach start month. The combined project total and years of experience are calculated from them. Shown in the hero trust lines, the marketplace badges, the founder pages and the masterclass page.",
    schema: founderStatsContentSchema,
    defaults: FOUNDER_STATS_DEFAULT,
    paths: [
      "/",
      "/about",
      "/about/founder",
      "/agencies",
      "/cold-email",
      "/track-record",
      "/masterclass/lead-generation-cold-email",
    ],
  }),
  testimonials: defineEntry({
    title: "Testimonials",
    description:
      "Client reviews from Upwork and Fiverr: quote, context line, source, verified 5-star rating, order, and whether each one is shown.",
    schema: testimonialsContentSchema,
    defaults: TESTIMONIALS_DEFAULT,
    paths: ["/", "/about/founder", "/testimonials", "/results", "/track-record", "/agencies"],
  }),
  pricing: defineEntry({
    title: "Pricing",
    description:
      "Managed plan names, monthly prices, setup fees, taglines and features; one-time service names and prices; the notes and terms under the plans. Plans and services can't be added or removed here.",
    schema: pricingContentSchema,
    defaults: PRICING_DEFAULT,
    paths: ["/", "/pricing", "/agencies", "/contact", ...SERVICES.map((service) => `/services/${service.slug}`)],
  }),
  infrastructure: defineEntry({
    title: "Cold email infrastructure",
    description:
      "Inbox, domain and sending workspace prices shown in the cold email infrastructure section on /pricing and the cold email outreach service page, plus the inbox order page's setup fee and inboxes per domain.",
    schema: infrastructureContentSchema,
    defaults: INFRASTRUCTURE_DEFAULT,
    paths: ["/pricing", "/services/cold-email-outreach", "/cold-email-inboxes"],
  }),
};

export type SiteContentKey = keyof typeof SITE_CONTENT_REGISTRY;
export type SiteContentData<K extends SiteContentKey> = z.infer<(typeof SITE_CONTENT_REGISTRY)[K]["schema"]>;

export const SITE_CONTENT_KEYS = Object.keys(SITE_CONTENT_REGISTRY) as SiteContentKey[];

export function isSiteContentKey(value: unknown): value is SiteContentKey {
  return typeof value === "string" && Object.hasOwn(SITE_CONTENT_REGISTRY, value);
}

/** The cache tag for a block. Saving or resetting it calls `updateTag()` with this. */
export function siteContentTag(key: SiteContentKey): string {
  return `site-content:${key}`;
}
