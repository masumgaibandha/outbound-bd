// @vitest-environment jsdom
// Must be the first import — points MONGODB_URI at an isolated in-memory
// instance. Auth is enforced by the shared `/admin` layout.
import { mongod } from "../../helpers/mongodb-memory-server";

import { render, screen, within } from "@testing-library/react";
import mongoose from "mongoose";
import type { ComponentProps } from "react";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

// Every admin page checks the session first (requireAdminPage); that check has its own tests.
vi.mock("@/lib/agency-admin/page-guard", () => ({
  requireAdminPage: async () => ({ actor: "Masum", sessionId: "64b000000000000000000001" }),
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} />
  ),
}));

import AdminBlogPage from "@/app/admin/(panel)/blog/page";
import { BlogCategory } from "@/lib/models/blog-category";
import { BlogPost } from "@/lib/models/blog-post";
import { connectToDatabase } from "@/lib/mongoose";

afterEach(async () => {
  await Promise.all([BlogPost.deleteMany({}), BlogCategory.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

async function createPost(overrides: Record<string, unknown> = {}) {
  return BlogPost.create({
    title: "Live post",
    slug: "live-post",
    summary: "S",
    categorySlug: "cold-email",
    status: "PUBLISHED",
    publishedAt: new Date("2020-01-15T00:00:00Z"),
    body: "Hi",
    coverImageUrl: "https://store.public.blob.vercel-storage.com/blog/cover.png",
    ...overrides,
  });
}

describe("AdminBlogPage", () => {
  it("shows an empty state and an Add post link", async () => {
    await connectToDatabase();
    render(await AdminBlogPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText(/No posts yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add post" }).getAttribute("href")).toBe("/admin/blog/new");
  });

  it("lists posts newest first with cover, status, date and actions", async () => {
    await BlogCategory.create({ name: "Cold Email", slug: "cold-email" });
    const live = await createPost();
    const draft = await createPost({
      title: "Draft post",
      slug: "draft-post",
      status: "DRAFT",
      publishedAt: new Date("2021-03-01T00:00:00Z"),
      coverImageUrl: undefined,
    });

    render(await AdminBlogPage({ searchParams: Promise.resolve({}) }));

    const rows = screen.getAllByRole("row").slice(1);
    expect(within(rows[0]).getByText("Draft post")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Draft")).toBeInTheDocument();
    expect(within(rows[0]).getByText("View").tagName).toBe("SPAN");

    const liveRow = rows[1];
    expect(within(liveRow).getByText("Published")).toBeInTheDocument();
    expect(within(liveRow).getByText("2020-01-15")).toBeInTheDocument();
    expect(liveRow.querySelector("img")?.getAttribute("src")).toContain("cover.png");
    expect(within(liveRow).getByRole("link", { name: "Edit" }).getAttribute("href")).toBe(`/admin/blog/${live.id}`);
    expect(within(liveRow).getByRole("link", { name: "Preview" }).getAttribute("href")).toBe(`/admin/blog/${live.id}/preview`);
    expect(within(liveRow).getByRole("link", { name: "View" }).getAttribute("href")).toBe("/blog/live-post");
    expect(within(liveRow).getByRole("button", { name: "Delete" })).toBeInTheDocument();
    expect(draft.id).toBeTruthy();
  });
});
