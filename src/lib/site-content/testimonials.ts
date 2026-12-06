import { z } from "zod";

import { testimonials as defaultTestimonials, type Testimonial } from "@/components/public/testimonials-data";

/**
 * The `testimonials` content block: the founder's client reviews. The TS
 * default comes from `src/components/public/testimonials-data.ts`; staff
 * can edit, reorder and hide them from `/admin/content/testimonials`.
 *
 * Every testimonial keeps the `id` it has in testimonials-data.ts. Staff
 * cannot add or delete one here, and code refers to them by id (the
 * featured reviews in home-copy.ts and agency-proof-section.tsx). Quotes
 * must stay verbatim from the source review: that rule is shown in the
 * editor, it can't be checked here. Client-safe (no server imports).
 */

export const TESTIMONIAL_SOURCES = ["Upwork", "Fiverr"] as const;
export const MAX_QUOTE_LENGTH = 2_000;
export const MAX_CONTEXT_LENGTH = 120;

const testimonialItemSchema = z.strictObject({
  id: z.string(),
  quote: z
    .string()
    .trim()
    .min(1, "Enter the quote")
    .max(MAX_QUOTE_LENGTH, `Keep the quote under ${MAX_QUOTE_LENGTH} characters`),
  context: z
    .string()
    .trim()
    .min(1, "Enter the project or context line")
    .max(MAX_CONTEXT_LENGTH, `Keep it under ${MAX_CONTEXT_LENGTH} characters`),
  source: z.enum(TESTIMONIAL_SOURCES, "Choose Upwork or Fiverr"),
  /** Set only when the source review screenshot shows 5 stars. Shown as stars on the cards. */
  verifiedFiveStar: z.boolean(),
  /** Hidden testimonials stay saved but appear nowhere on the site. */
  hidden: z.boolean(),
});

export type TestimonialItem = z.infer<typeof testimonialItemSchema>;

const DEFAULT_IDS = defaultTestimonials.map((testimonial) => testimonial.id);

function toItem(testimonial: Testimonial): TestimonialItem {
  return {
    id: testimonial.id,
    quote: testimonial.quote,
    context: testimonial.context,
    source: testimonial.source,
    verifiedFiveStar: testimonial.rating === 5,
    hidden: false,
  };
}

/**
 * Saved order and edits win. A saved id the code no longer has is dropped;
 * a testimonial added to the code after the last save is appended, as in
 * the TS file. So a code change never invalidates a saved list.
 */
function alignWithCode(items: TestimonialItem[]): TestimonialItem[] {
  const known = items.filter((item) => DEFAULT_IDS.includes(item.id));
  const savedIds = new Set(known.map((item) => item.id));
  const added = defaultTestimonials.filter((testimonial) => !savedIds.has(testimonial.id)).map(toItem);
  return [...known, ...added];
}

export const testimonialsContentSchema = z
  .strictObject({
    items: z
      .array(testimonialItemSchema)
      .max(100)
      .refine((items) => new Set(items.map((item) => item.id)).size === items.length, "Each testimonial may appear once"),
  })
  .transform(({ items }) => ({ items: alignWithCode(items) }));

export type TestimonialsContent = z.output<typeof testimonialsContentSchema>;

/** The TS default: exactly what testimonials-data.ts says, none hidden. */
export const TESTIMONIALS_DEFAULT: TestimonialsContent = { items: defaultTestimonials.map(toItem) };

/** What public pages render: visible testimonials, in saved order. */
export function visibleTestimonials(content: TestimonialsContent): Testimonial[] {
  return content.items
    .filter((item) => !item.hidden)
    .map(({ id, quote, context, source, verifiedFiveStar }) => ({
      id,
      quote,
      context,
      source,
      ...(verifiedFiveStar ? { rating: 5 as const } : {}),
    }));
}

/** The visible testimonials among `ids`, in `ids` order (featured lists stay in code). */
export function pickTestimonials(testimonials: readonly Testimonial[], ids: readonly string[]): Testimonial[] {
  return ids
    .map((id) => testimonials.find((testimonial) => testimonial.id === id))
    .filter((testimonial): testimonial is Testimonial => testimonial !== undefined);
}
