// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` in mockAdminRequestHeaders() decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);

const revalidatePathMock = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`redirect:${url}`);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));

import {
  createCategoryAction,
  deleteCategoryAction,
  deletePostAction,
  savePostAction,
} from "@/app/admin/(panel)/blog/actions";
import { ORIGIN_REJECTED_MESSAGE, SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";
import { RATE_LIMIT_COLLECTION } from "@/lib/masterclass/rate-limit";
import { BlogCategory } from "@/lib/models/blog-category";
import { BlogPost } from "@/lib/models/blog-post";
import { connectToDatabase } from "@/lib/mongoose";
import { mockAdminRequestHeaders } from "../helpers/agency-admin-request";

const initial = { ok: true, message: "" };

function postForm(overrides: Record<string, string> = {}): FormData {
  const formData = new FormData();
  const fields: Record<string, string> = {
    title: "Cold email basics",
    slug: "cold-email-basics",
    summary: "The basics.",
    categorySlug: "cold-email",
    status: "PUBLISHED",
    publishedOn: "2026-11-20",
    coverImageUrl: "",
    coverImageAlt: "",
    body: "## Intro\n\nHello.",
    metaTitle: "",
    ogImageUrl: "",
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return formData;
}

async function createPost(slug = "existing") {
  return BlogPost.create({
    title: "Existing",
    slug,
    summary: "S",
    categorySlug: "cold-email",
    status: "PUBLISHED",
    publishedAt: new Date("2026-11-01"),
    body: "Hi",
  });
}

beforeAll(async () => {
  await connectToDatabase();
  await BlogPost.init();
});

beforeEach(async () => {
  const connection = await connectToDatabase();
  await Promise.all([
    BlogPost.deleteMany({}),
    BlogCategory.deleteMany({}),
    connection.connection.db?.collection(RATE_LIMIT_COLLECTION).deleteMany({}),
  ]);
  await BlogCategory.create({ name: "Cold Email", slug: "cold-email" });
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllEnvs();
  headersMock.mockReset();
  revalidatePathMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("savePostAction", () => {
  it("creates a post and redirects to its editor", async () => {
    mockAdminRequestHeaders(headersMock);
    const error = await savePostAction(null, initial, postForm()).catch((caught: unknown) => caught);

    const post = await BlogPost.findOne({ slug: "cold-email-basics" });
    expect(post).not.toBeNull();
    expect(error).toBeInstanceOf(RedirectSignal);
    expect((error as RedirectSignal).url).toBe(`/admin/blog/${post!.id}?created=1`);
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog");
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog/cold-email-basics");
  });

  it("updates an existing post and revalidates both the old and new slug", async () => {
    const existing = await createPost();
    mockAdminRequestHeaders(headersMock);
    const result = await savePostAction(existing.id, initial, postForm({ slug: "renamed" }));

    expect(result).toEqual({ ok: true, message: "Post saved." });
    expect((await BlogPost.findById(existing.id))?.slug).toBe("renamed");
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog/existing");
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog/renamed");
  });

  it("returns a validation message and saves nothing for invalid input", async () => {
    mockAdminRequestHeaders(headersMock);
    const result = await savePostAction(null, initial, postForm({ summary: "x".repeat(161) }));
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/160/);
    expect(await BlogPost.countDocuments()).toBe(0);
  });

  it("refuses a slug another post uses", async () => {
    await createPost("cold-email-basics");
    mockAdminRequestHeaders(headersMock);
    const result = await savePostAction(null, initial, postForm());
    expect(result).toEqual({ ok: false, message: expect.stringMatching(/already uses this slug/) });
  });

  it("rejects an unauthorized request", async () => {
    mockAdminRequestHeaders(headersMock, { signedIn: false });
    expect(await savePostAction(null, initial, postForm())).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });
    expect(await BlogPost.countDocuments()).toBe(0);
  });

  it("rejects a cross-origin request", async () => {
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example.com" });
    expect(await savePostAction(null, initial, postForm())).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await BlogPost.countDocuments()).toBe(0);
  });
});

describe("deletePostAction", () => {
  it("deletes the post and returns to the list", async () => {
    const existing = await createPost();
    mockAdminRequestHeaders(headersMock);
    const error = await deletePostAction(existing.id).catch((caught: unknown) => caught);
    expect((error as RedirectSignal).url).toBe("/admin/blog?deleted=1");
    expect(await BlogPost.countDocuments()).toBe(0);
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog/existing");
  });

  it("rejects an unauthorized request and keeps the post", async () => {
    const existing = await createPost();
    mockAdminRequestHeaders(headersMock, { signedIn: false });
    expect(await deletePostAction(existing.id)).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });
    expect(await BlogPost.countDocuments()).toBe(1);
  });

  it("rejects an invalid id", async () => {
    mockAdminRequestHeaders(headersMock);
    expect(await deletePostAction("not-an-id")).toEqual({ ok: false, message: "Invalid post." });
  });
});

describe("category actions", () => {
  it("adds a category", async () => {
    mockAdminRequestHeaders(headersMock);
    const formData = new FormData();
    formData.set("name", "LinkedIn Outreach");
    const result = await createCategoryAction(initial, formData);
    expect(result).toMatchObject({ ok: true, category: { name: "LinkedIn Outreach", slug: "linkedin-outreach" } });
  });

  it("refuses to delete a category in use", async () => {
    await createPost();
    mockAdminRequestHeaders(headersMock);
    expect(await deleteCategoryAction("cold-email")).toMatchObject({ ok: false });
    expect(await BlogCategory.countDocuments()).toBe(1);
  });
});
