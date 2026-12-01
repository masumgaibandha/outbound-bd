import "server-only";

import type { QueryFilter, Types } from "mongoose";

import { dhakaDateOnlyToUtcStart } from "@/lib/agency-admin/timezone";
import { slugify } from "@/lib/blog/slug";
import type { BlogPostInput } from "@/lib/blog/validation";
import { BlogCategory, type BlogCategoryDocument } from "@/lib/models/blog-category";
import { BlogPost, type BlogPostDocument } from "@/lib/models/blog-post";
import { connectToDatabase } from "@/lib/mongoose";

/*
 * Every blog database query lives here. Public readers (the `/blog` pages,
 * the RSS feed, the sitemap) only ever go through the `listPublished*` /
 * `getPublishedPostBySlug` functions, which all apply `publicPostFilter()`
 * — so a draft or a future-dated post can never leak through a page that
 * forgot to filter.
 */

type LeanPost = BlogPostDocument & { _id: Types.ObjectId };
type LeanCategory = BlogCategoryDocument & { _id: Types.ObjectId };

export interface BlogPostRecord {
  id: string;
  title: string;
  slug: string;
  summary: string;
  categorySlug: string;
  status: BlogPostDocument["status"];
  publishedAt: Date;
  coverImageUrl?: string;
  coverImageAlt?: string;
  body: string;
  metaTitle?: string;
  ogImageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BlogCategoryRecord {
  name: string;
  slug: string;
}

function toRecord(post: LeanPost): BlogPostRecord {
  return {
    id: String(post._id),
    title: post.title,
    slug: post.slug,
    summary: post.summary,
    categorySlug: post.categorySlug,
    status: post.status,
    publishedAt: post.publishedAt,
    coverImageUrl: post.coverImageUrl || undefined,
    coverImageAlt: post.coverImageAlt || undefined,
    body: post.body ?? "",
    metaTitle: post.metaTitle || undefined,
    ogImageUrl: post.ogImageUrl || undefined,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  };
}

/** The one rule for "visible to the public": published, and the publish date has arrived. */
export function publicPostFilter(now: Date = new Date()): QueryFilter<BlogPostDocument> {
  return { status: "PUBLISHED", publishedAt: { $lte: now } };
}

export function isPostPublic(post: Pick<BlogPostRecord, "status" | "publishedAt">, now: Date = new Date()): boolean {
  return post.status === "PUBLISHED" && post.publishedAt.getTime() <= now.getTime();
}

const NEWEST_FIRST = { publishedAt: -1, createdAt: -1 } as const;

/* ---------------------------------------------------------------- admin */

/** Generous ceiling for a single founder's blog; the admin list isn't paginated. */
const MAX_ADMIN_ROWS = 1000;

export async function listPostsForAdmin(): Promise<BlogPostRecord[]> {
  await connectToDatabase();
  const rows = await BlogPost.find().sort(NEWEST_FIRST).limit(MAX_ADMIN_ROWS).lean<LeanPost[]>();
  return rows.map(toRecord);
}

export async function getPostById(id: string): Promise<BlogPostRecord | null> {
  await connectToDatabase();
  const post = await BlogPost.findById(id).lean<LeanPost>();
  return post ? toRecord(post) : null;
}

export type SavePostResult =
  | { ok: true; post: BlogPostRecord }
  | { ok: false; reason: "slug-taken" | "unknown-category" | "not-found" };

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === 11000;
}

function inputToFields(input: BlogPostInput) {
  return {
    title: input.title,
    slug: input.slug,
    summary: input.summary,
    categorySlug: input.categorySlug,
    status: input.status,
    publishedAt: dhakaDateOnlyToUtcStart(input.publishedOn),
    body: input.body,
  };
}

/** Optional fields left empty in the form are removed from the document, not stored as "". */
function optionalFields(input: BlogPostInput) {
  const set: Record<string, string> = {};
  const unset: Record<string, ""> = {};
  for (const key of ["coverImageUrl", "coverImageAlt", "metaTitle", "ogImageUrl"] as const) {
    const value = input[key];
    if (value) set[key] = value;
    else unset[key] = "";
  }
  return { set, unset };
}

/**
 * Creates (`id === null`) or updates a post. The slug must be unique across
 * every post (drafts included) and the category must exist; both are
 * checked here, and the slug again by the unique index, so two saves racing
 * for the same slug can't both win.
 */
export async function savePost(id: string | null, input: BlogPostInput): Promise<SavePostResult> {
  await connectToDatabase();

  const category = await BlogCategory.exists({ slug: input.categorySlug });
  if (!category) return { ok: false, reason: "unknown-category" };

  const clash = await BlogPost.exists(id ? { slug: input.slug, _id: { $ne: id } } : { slug: input.slug });
  if (clash) return { ok: false, reason: "slug-taken" };

  const { set, unset } = optionalFields(input);

  try {
    if (id === null) {
      const created = await BlogPost.create({ ...inputToFields(input), ...set });
      return { ok: true, post: toRecord(created.toObject() as LeanPost) };
    }

    const updated = await BlogPost.findByIdAndUpdate(
      id,
      { $set: { ...inputToFields(input), ...set }, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
      { returnDocument: "after", runValidators: true },
    ).lean<LeanPost>();
    if (!updated) return { ok: false, reason: "not-found" };
    return { ok: true, post: toRecord(updated) };
  } catch (error) {
    if (isDuplicateKeyError(error)) return { ok: false, reason: "slug-taken" };
    throw error;
  }
}

export async function deletePost(id: string): Promise<BlogPostRecord | null> {
  await connectToDatabase();
  const deleted = await BlogPost.findByIdAndDelete(id).lean<LeanPost>();
  return deleted ? toRecord(deleted) : null;
}

/* ----------------------------------------------------------- categories */

export async function listCategories(): Promise<BlogCategoryRecord[]> {
  await connectToDatabase();
  const rows = await BlogCategory.find().sort({ name: 1 }).lean<LeanCategory[]>();
  return rows.map((row) => ({ name: row.name, slug: row.slug }));
}

export type CreateCategoryResult =
  | { ok: true; category: BlogCategoryRecord; alreadyExisted: boolean }
  | { ok: false; reason: "invalid-name" };

/** Adding a name that already exists (same slug) returns the existing category instead of failing. */
export async function createCategory(name: string): Promise<CreateCategoryResult> {
  const slug = slugify(name);
  if (!slug) return { ok: false, reason: "invalid-name" };

  await connectToDatabase();
  const existing = await BlogCategory.findOne({ slug }).lean<LeanCategory>();
  if (existing) return { ok: true, category: { name: existing.name, slug: existing.slug }, alreadyExisted: true };

  try {
    const created = await BlogCategory.create({ name, slug });
    return { ok: true, category: { name: created.name, slug: created.slug }, alreadyExisted: false };
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    const raced = await BlogCategory.findOne({ slug }).lean<LeanCategory>();
    if (!raced) throw error;
    return { ok: true, category: { name: raced.name, slug: raced.slug }, alreadyExisted: true };
  }
}

export type DeleteCategoryResult = { ok: true } | { ok: false; reason: "in-use" | "not-found" };

/** A category still used by any post (draft or published) can't be deleted. */
export async function deleteCategory(slug: string): Promise<DeleteCategoryResult> {
  await connectToDatabase();
  if (await BlogPost.exists({ categorySlug: slug })) return { ok: false, reason: "in-use" };
  const deleted = await BlogCategory.findOneAndDelete({ slug });
  return deleted ? { ok: true } : { ok: false, reason: "not-found" };
}

/* --------------------------------------------------------------- public */

export async function listPublishedPosts(
  options: { categorySlug?: string; limit?: number; now?: Date } = {},
): Promise<BlogPostRecord[]> {
  await connectToDatabase();
  const query: QueryFilter<BlogPostDocument> = { ...publicPostFilter(options.now) };
  if (options.categorySlug) query.categorySlug = options.categorySlug;
  const rows = await BlogPost.find(query)
    .sort(NEWEST_FIRST)
    .limit(options.limit ?? MAX_ADMIN_ROWS)
    .lean<LeanPost[]>();
  return rows.map(toRecord);
}

export async function getPublishedPostBySlug(slug: string, now: Date = new Date()): Promise<BlogPostRecord | null> {
  await connectToDatabase();
  const post = await BlogPost.findOne({ ...publicPostFilter(now), slug }).lean<LeanPost>();
  return post ? toRecord(post) : null;
}

/** Up to `limit` other public posts from the same category, newest first. */
export async function listRelatedPosts(
  post: Pick<BlogPostRecord, "id" | "categorySlug">,
  limit = 3,
  now: Date = new Date(),
): Promise<BlogPostRecord[]> {
  await connectToDatabase();
  const rows = await BlogPost.find({ ...publicPostFilter(now), categorySlug: post.categorySlug, _id: { $ne: post.id } })
    .sort(NEWEST_FIRST)
    .limit(limit)
    .lean<LeanPost[]>();
  return rows.map(toRecord);
}

/** Categories that have at least one public post, for the `/blog` filter. */
export async function listPublicCategories(now: Date = new Date()): Promise<BlogCategoryRecord[]> {
  await connectToDatabase();
  const usedSlugs: string[] = await BlogPost.distinct("categorySlug", publicPostFilter(now));
  if (usedSlugs.length === 0) return [];
  const rows = await BlogCategory.find({ slug: { $in: usedSlugs } }).sort({ name: 1 }).lean<LeanCategory[]>();
  return rows.map((row) => ({ name: row.name, slug: row.slug }));
}

/** `slug -> name` for every category, used to label posts on cards. */
export async function getCategoryNameMap(): Promise<Map<string, string>> {
  const categories = await listCategories();
  return new Map(categories.map((category) => [category.slug, category.name]));
}
