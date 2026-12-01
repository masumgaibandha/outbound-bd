// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  createCategory,
  deleteCategory,
  getPublishedPostBySlug,
  listPublicCategories,
  listPublishedPosts,
  listRelatedPosts,
  savePost,
} from "@/lib/blog/posts-repository";
import type { BlogPostInput } from "@/lib/blog/validation";
import { BlogCategory } from "@/lib/models/blog-category";
import { BlogPost } from "@/lib/models/blog-post";
import { connectToDatabase } from "@/lib/mongoose";

const NOW = new Date("2026-12-01T12:00:00Z");

function input(overrides: Partial<BlogPostInput> = {}): BlogPostInput {
  return {
    title: "Cold email basics",
    slug: "cold-email-basics",
    summary: "The basics.",
    categorySlug: "cold-email",
    status: "PUBLISHED",
    publishedOn: "2026-11-20",
    body: "## Intro\n\nHello.",
    ...overrides,
  };
}

beforeAll(async () => {
  await connectToDatabase();
  await Promise.all([BlogPost.init(), BlogCategory.init()]);
});

beforeEach(async () => {
  await Promise.all([BlogPost.deleteMany({}), BlogCategory.deleteMany({})]);
  await BlogCategory.create([
    { name: "Cold Email", slug: "cold-email" },
    { name: "LinkedIn", slug: "linkedin" },
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("BlogPost model", () => {
  it("requires title, slug, summary, category and publish date, and defaults to DRAFT", async () => {
    const error = await BlogPost.create({}).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(mongoose.Error.ValidationError);
    const paths = Object.keys((error as mongoose.Error.ValidationError).errors);
    expect(paths).toEqual(expect.arrayContaining(["title", "slug", "summary", "categorySlug", "publishedAt"]));

    const post = await BlogPost.create({
      title: "T",
      slug: "t",
      summary: "S",
      categorySlug: "cold-email",
      publishedAt: NOW,
    });
    expect(post.status).toBe("DRAFT");
    expect(post.body).toBe("");
  });

  it("enforces a unique slug at the database level", async () => {
    const base = { title: "T", summary: "S", categorySlug: "cold-email", publishedAt: NOW };
    await BlogPost.create({ ...base, slug: "same" });
    await expect(BlogPost.create({ ...base, slug: "same" })).rejects.toMatchObject({ code: 11000 });
  });
});

describe("savePost", () => {
  it("creates a post, storing the publish date as Dhaka midnight", async () => {
    const result = await savePost(null, input({ coverImageUrl: "https://blob.example/a.png" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.post.publishedAt.toISOString()).toBe("2026-11-19T18:00:00.000Z");
    expect(result.post.coverImageUrl).toBe("https://blob.example/a.png");
  });

  it("rejects a slug another post already uses, and an unknown category", async () => {
    await savePost(null, input());
    expect(await savePost(null, input({ title: "Other" }))).toEqual({ ok: false, reason: "slug-taken" });
    expect(await savePost(null, input({ slug: "new", categorySlug: "nope" }))).toEqual({
      ok: false,
      reason: "unknown-category",
    });
  });

  it("updates in place and removes optional fields cleared in the form", async () => {
    const created = await savePost(null, input({ metaTitle: "Meta" }));
    if (!created.ok) throw new Error("create failed");
    const updated = await savePost(created.post.id, input({ title: "Renamed", metaTitle: undefined }));
    expect(updated.ok).toBe(true);
    const stored = await BlogPost.findById(created.post.id).lean<{ title: string; metaTitle?: string }>();
    expect(stored?.title).toBe("Renamed");
    expect(stored).not.toHaveProperty("metaTitle");
    expect(await BlogPost.countDocuments()).toBe(1);
  });
});

describe("public visibility", () => {
  beforeEach(async () => {
    await savePost(null, input({ slug: "live-old", publishedOn: "2026-10-01" }));
    await savePost(null, input({ slug: "live-new", publishedOn: "2026-11-25" }));
    await savePost(null, input({ slug: "draft", status: "DRAFT" }));
    await savePost(null, input({ slug: "future", publishedOn: "2027-01-01" }));
    await savePost(null, input({ slug: "linkedin-post", categorySlug: "linkedin", publishedOn: "2026-11-01" }));
  });

  it("lists only published posts whose date has arrived, newest first", async () => {
    const posts = await listPublishedPosts({ now: NOW });
    expect(posts.map((post) => post.slug)).toEqual(["live-new", "linkedin-post", "live-old"]);
  });

  it("filters by category", async () => {
    const posts = await listPublishedPosts({ categorySlug: "linkedin", now: NOW });
    expect(posts.map((post) => post.slug)).toEqual(["linkedin-post"]);
  });

  it("never returns a draft or future post by slug", async () => {
    expect(await getPublishedPostBySlug("draft", NOW)).toBeNull();
    expect(await getPublishedPostBySlug("future", NOW)).toBeNull();
    expect(await getPublishedPostBySlug("live-new", NOW)).not.toBeNull();
  });

  it("finds related public posts in the same category, excluding the post itself", async () => {
    const post = await getPublishedPostBySlug("live-new", NOW);
    const related = await listRelatedPosts(post!, 3, NOW);
    expect(related.map((relatedPost) => relatedPost.slug)).toEqual(["live-old"]);
  });

  it("lists only categories with a public post", async () => {
    await BlogCategory.create({ name: "Empty", slug: "empty" });
    const categories = await listPublicCategories(NOW);
    expect(categories.map((category) => category.slug)).toEqual(["cold-email", "linkedin"]);
  });
});

describe("categories", () => {
  it("creates a category from a name and returns an existing one instead of duplicating", async () => {
    const first = await createCategory("Lead Generation");
    expect(first).toEqual({ ok: true, category: { name: "Lead Generation", slug: "lead-generation" }, alreadyExisted: false });
    const second = await createCategory("lead generation");
    expect(second).toMatchObject({ ok: true, alreadyExisted: true });
    expect(await BlogCategory.countDocuments({ slug: "lead-generation" })).toBe(1);
  });

  it("won't delete a category a post still uses", async () => {
    await savePost(null, input());
    expect(await deleteCategory("cold-email")).toEqual({ ok: false, reason: "in-use" });
    expect(await deleteCategory("linkedin")).toEqual({ ok: true });
  });
});
