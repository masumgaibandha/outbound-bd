import { z } from "zod";

import { isValidDateOnly } from "@/lib/agency-admin/timezone";
import { MAX_SLUG_LENGTH, SLUG_PATTERN } from "@/lib/blog/slug";

/**
 * Zod schemas for every untrusted blog input: the editor's Server Action
 * form data, category names, ids, and the public `?category=` param.
 * Client-safe (no server imports), so the editor can share the limits.
 */

const MONGO_OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const MAX_TITLE_LENGTH = 200;
export const MAX_SUMMARY_LENGTH = 160;
export const MAX_META_TITLE_LENGTH = 70;
export const MAX_ALT_LENGTH = 200;
export const MAX_BODY_LENGTH = 100_000;
export const MAX_CATEGORY_NAME_LENGTH = 60;

export const BLOG_POST_STATUS_VALUES = ["DRAFT", "PUBLISHED"] as const;
export const blogPostStatusSchema = z.enum(BLOG_POST_STATUS_VALUES);
export type BlogPostStatusValue = (typeof BLOG_POST_STATUS_VALUES)[number];

export const blogPostIdSchema = z.string().regex(MONGO_OBJECT_ID_PATTERN, "Invalid post id");

export const blogSlugSchema = z
  .string()
  .trim()
  .min(1, "Enter a slug")
  .max(MAX_SLUG_LENGTH, `Slug is too long (${MAX_SLUG_LENGTH} characters max)`)
  .regex(SLUG_PATTERN, "Slug may only use lowercase letters, numbers and single hyphens");

/** Only https URLs: uploaded images are public Vercel Blob URLs. */
const httpsUrlSchema = z
  .string()
  .trim()
  .max(2000, "URL is too long")
  .pipe(z.url({ protocol: /^https$/, error: "Enter a valid https URL" }));

/** An empty form field means "not set", never an empty string in the database. */
function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => {
    if (value === null || value === undefined) return undefined;
    const text = String(value).trim();
    return text === "" ? undefined : text;
  }, schema.optional());
}

export const blogPostInputSchema = z.object({
  title: z.string().trim().min(1, "Enter a title").max(MAX_TITLE_LENGTH, "Title is too long"),
  slug: blogSlugSchema,
  summary: z
    .string()
    .trim()
    .min(1, "Enter a summary")
    .max(MAX_SUMMARY_LENGTH, `Summary is too long (${MAX_SUMMARY_LENGTH} characters max)`),
  categorySlug: z.string().trim().regex(SLUG_PATTERN, "Choose a category"),
  status: blogPostStatusSchema,
  publishedOn: z.string().trim().refine(isValidDateOnly, "Enter a valid publish date (YYYY-MM-DD)"),
  coverImageUrl: optional(httpsUrlSchema),
  coverImageAlt: optional(z.string().max(MAX_ALT_LENGTH, "Cover alt text is too long")),
  body: z.string().max(MAX_BODY_LENGTH, "Body is too long"),
  metaTitle: optional(z.string().max(MAX_META_TITLE_LENGTH, `Meta title is too long (${MAX_META_TITLE_LENGTH} characters max)`)),
  ogImageUrl: optional(httpsUrlSchema),
});

export type BlogPostInput = z.infer<typeof blogPostInputSchema>;

export const blogCategoryNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a category name")
  .max(MAX_CATEGORY_NAME_LENGTH, "Category name is too long");

/** The public `/blog?category=` filter. Anything invalid means "all categories". */
export function parseCategoryParam(raw: string | string[] | undefined): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const result = blogSlugSchema.safeParse(value ?? "");
  return result.success ? result.data : undefined;
}

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"] as const;

/** Under Vercel's 4.5 MB request body limit for a server upload. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
