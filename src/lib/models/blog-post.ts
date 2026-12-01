import "server-only";

import { Schema, model, models } from "mongoose";

/**
 * A blog post, written and published by staff from `/admin/blog`. Public
 * pages only ever show a post that is `PUBLISHED` *and* whose `publishedAt`
 * is not in the future — see `PUBLIC_POST_FILTER` in
 * `src/lib/blog/posts-repository.ts`, the one place that rule lives.
 */
export type BlogPostStatus = "DRAFT" | "PUBLISHED";

export interface BlogPostDocument {
  title: string;
  /** URL segment under `/blog/`. Unique across every post, drafts included. */
  slug: string;
  /** Shown on cards and used as the meta description. 160 characters max. */
  summary: string;
  /** A `BlogCategory.slug`. */
  categorySlug: string;
  status: BlogPostStatus;
  /** When the post goes (or went) live. A future date keeps a published post hidden until then. */
  publishedAt: Date;
  /** Public Vercel Blob URL, if a cover was uploaded. */
  coverImageUrl?: string;
  coverImageAlt?: string;
  /** Markdown source. Rendered and sanitized at read time, never stored as HTML. */
  body: string;
  /** Overrides `title` in the `<title>` tag and OG title when set. */
  metaTitle?: string;
  /** Overrides the cover as the OG/Twitter image when set. */
  ogImageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const blogPostSchema = new Schema<BlogPostDocument>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    summary: { type: String, required: true, trim: true },
    categorySlug: { type: String, required: true, trim: true },
    status: { type: String, required: true, default: "DRAFT" },
    publishedAt: { type: Date, required: true },
    coverImageUrl: { type: String, trim: true },
    coverImageAlt: { type: String, trim: true },
    // Not `required`: Mongoose treats "" as missing, and a new draft may have no body yet.
    body: { type: String, default: "" },
    metaTitle: { type: String, trim: true },
    ogImageUrl: { type: String, trim: true },
  },
  { timestamps: true },
);

blogPostSchema.index({ slug: 1 }, { unique: true, name: "uniq_slug" });
blogPostSchema.index({ status: 1, publishedAt: -1 });
blogPostSchema.index({ categorySlug: 1, status: 1, publishedAt: -1 });
blogPostSchema.index({ createdAt: -1 });

export const BlogPost = models.BlogPost ?? model<BlogPostDocument>("BlogPost", blogPostSchema);
