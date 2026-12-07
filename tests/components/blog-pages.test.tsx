// @vitest-environment jsdom
// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import { render, screen, within } from "@testing-library/react";
import mongoose from "mongoose";
import type { ComponentProps } from "react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Static image imports resolve to bare strings under Vitest, which
// next/image rejects; same stand-in as the other page tests.
vi.mock("next/image", () => ({
  default: ({ src, alt }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} />
  ),
}));

import BlogIndexPage, { metadata as indexMetadata } from "@/app/(public)/blog/page";
import BlogPostPage, { generateMetadata } from "@/app/(public)/blog/[slug]/page";
import {
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
} from "@/components/public/site-config";
import { BlogCategory } from "@/lib/models/blog-category";
import { BlogPost } from "@/lib/models/blog-post";
import { connectToDatabase } from "@/lib/mongoose";

import { footerNavLinks, headerNavLinks } from "../helpers/nav";

const PAST = new Date("2020-01-15T00:00:00Z");
const FUTURE = new Date("2099-01-01T00:00:00Z");

async function createPost(overrides: Record<string, unknown> = {}) {
  return BlogPost.create({
    title: "Cold email basics",
    slug: "cold-email-basics",
    summary: "What actually matters in your first campaign.",
    categorySlug: "cold-email",
    status: "PUBLISHED",
    publishedAt: PAST,
    body: "## Why it works\n\nShort answer.\n\n<script>alert(1)</script>",
    coverImageUrl: "https://store.public.blob.vercel-storage.com/blog/cover.png",
    coverImageAlt: "Campaign dashboard",
    ...overrides,
  });
}

function params(slug: string) {
  return { params: Promise.resolve({ slug }) };
}

beforeAll(async () => {
  await connectToDatabase();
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

describe("Blog navigation", () => {
  it("appears in the main nav and the footer", () => {
    expect(headerNavLinks()).toContainEqual({ href: "/blog", label: "Blog" });
    expect(footerNavLinks()).toContainEqual({ href: "/blog", label: "Blog" });
  });
});

describe("/blog", () => {
  it("has its own canonical and advertises the RSS feed", () => {
    expect(indexMetadata.alternates?.canonical).toBe("/blog");
    expect(JSON.stringify(indexMetadata.alternates?.types)).toContain("/blog/rss.xml");
  });

  it("lists public posts newest first with summary, category and reading time, hiding drafts and future posts", async () => {
    await createPost({ slug: "older", title: "Older post", publishedAt: new Date("2019-05-01") });
    await createPost({ slug: "newer", title: "Newer post" });
    await createPost({ slug: "draft", title: "Draft post", status: "DRAFT" });
    await createPost({ slug: "scheduled", title: "Scheduled post", publishedAt: FUTURE });

    render(await BlogIndexPage({ searchParams: Promise.resolve({}) }));

    const titles = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(titles).toEqual(["All posts", "Newer post", "Older post"]);
    expect(screen.queryByText("Draft post")).toBeNull();
    expect(screen.queryByText("Scheduled post")).toBeNull();
    expect(screen.getAllByText("What actually matters in your first campaign.")).toHaveLength(2);
    expect(screen.getAllByText("1 min read")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Newer post" }).getAttribute("href")).toBe("/blog/newer");
  });

  it("filters by category", async () => {
    await createPost({ slug: "email-post", title: "Email post" });
    await createPost({ slug: "linkedin-post", title: "LinkedIn post", categorySlug: "linkedin" });

    render(await BlogIndexPage({ searchParams: Promise.resolve({ category: "linkedin" }) }));

    expect(screen.getByText("LinkedIn post")).toBeInTheDocument();
    expect(screen.queryByText("Email post")).toBeNull();
    const filter = screen.getByRole("navigation", { name: "Filter by category" });
    expect(within(filter).getByRole("link", { name: "LinkedIn" }).getAttribute("aria-current")).toBe("page");
    expect(within(filter).getByRole("link", { name: "All" }).getAttribute("href")).toBe("/blog");
  });

  it("shows a coming-soon empty state with the booking button when nothing is published", async () => {
    await createPost({ status: "DRAFT" });
    await createPost({ slug: "scheduled", publishedAt: FUTURE });
    render(await BlogIndexPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("First articles are coming soon.")).toBeInTheDocument();
    const cta = screen.getByRole("link", { name: STRATEGY_CALL_LABEL });
    expect(cta.getAttribute("href")).toBe(STRATEGY_CALL_HREF);
    expect(screen.queryByRole("navigation", { name: "Filter by category" })).toBeNull();
  });

  it("keeps a plain message for an empty category filter", async () => {
    await createPost();
    render(await BlogIndexPage({ searchParams: Promise.resolve({ category: "linkedin" }) }));
    expect(screen.getByText("No posts in this category yet.")).toBeInTheDocument();
    expect(screen.queryByText("First articles are coming soon.")).toBeNull();
  });
});

describe("/blog/[slug]", () => {
  it("renders the article with author, date, reading time, sanitized body and the booking CTA", async () => {
    await createPost();
    const { container } = render(await BlogPostPage(params("cold-email-basics")));

    expect(screen.getByRole("heading", { level: 1, name: "Cold email basics" })).toBeInTheDocument();
    expect(screen.getByText("Abdullah Al Masum")).toBeInTheDocument();
    expect(screen.getByText("January 15, 2020")).toBeInTheDocument();
    expect(screen.getByText(/1 min read/)).toBeInTheDocument();
    expect(screen.getByAltText("Campaign dashboard")).toBeInTheDocument();

    const heading = container.querySelector("h2#why-it-works");
    expect(heading?.querySelector('a[href="#why-it-works"]')).not.toBeNull();
    expect(container.querySelector(".blog-prose script")).toBeNull();

    expect(screen.getByText("Want this done for you?")).toBeInTheDocument();
    const cta = screen.getByRole("link", { name: STRATEGY_CALL_LABEL });
    expect(cta.getAttribute("href")).toBe(STRATEGY_CALL_HREF);

    // The free checker card closes every post.
    expect(within(screen.getByTestId("deliverability-checker-card")).getByRole("link", { name: /Check my domain/ })).toHaveAttribute(
      "href",
      "/tools/email-deliverability-checker",
    );
  });

  it("adds Article JSON-LD", async () => {
    await createPost();
    const { container } = render(await BlogPostPage(params("cold-email-basics")));
    const script = container.querySelector('script[type="application/ld+json"]');
    const jsonLd = JSON.parse(script?.textContent ?? "{}");
    expect(jsonLd).toMatchObject({
      "@type": "Article",
      headline: "Cold email basics",
      datePublished: PAST.toISOString(),
      author: { "@type": "Person", name: "Abdullah Al Masum" },
      image: ["https://store.public.blob.vercel-storage.com/blog/cover.png"],
      url: "http://localhost:3000/blog/cold-email-basics",
    });
  });

  it("shows related posts from the same category only", async () => {
    await createPost();
    await createPost({ slug: "same-category", title: "Same category post" });
    await createPost({ slug: "other-category", title: "Other category post", categorySlug: "linkedin" });
    await createPost({ slug: "same-draft", title: "Same category draft", status: "DRAFT" });

    render(await BlogPostPage(params("cold-email-basics")));

    const related = screen.getByRole("region", { name: "Related posts" });
    expect(within(related).getByText("Same category post")).toBeInTheDocument();
    expect(within(related).queryByText("Other category post")).toBeNull();
    expect(within(related).queryByText("Same category draft")).toBeNull();
  });

  it("builds per-post metadata: title, description, canonical, OG image (override first, then cover)", async () => {
    await createPost({ metaTitle: "Cold email basics for founders" });
    const metadata = await generateMetadata(params("cold-email-basics"));
    expect(metadata.title).toBe("Cold email basics for founders");
    expect(metadata.description).toBe("What actually matters in your first campaign.");
    expect(metadata.alternates?.canonical).toBe("/blog/cold-email-basics");
    expect(JSON.stringify(metadata.openGraph?.images)).toContain("blog/cover.png");

    await BlogPost.updateOne({ slug: "cold-email-basics" }, { ogImageUrl: "https://example.com/og.png" });
    const overridden = await generateMetadata(params("cold-email-basics"));
    expect(JSON.stringify(overridden.openGraph?.images)).toContain("https://example.com/og.png");
  });

  it.each([
    ["a draft", { status: "DRAFT" }],
    ["a future-dated post", { publishedAt: FUTURE }],
  ])("404s for %s", async (_label, overrides) => {
    await createPost(overrides);
    await expect(BlogPostPage(params("cold-email-basics"))).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
    const metadata = await generateMetadata(params("cold-email-basics"));
    expect(metadata.robots).toEqual({ index: false });
  });
});
