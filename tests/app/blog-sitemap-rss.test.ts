// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { GET as rss } from "@/app/(public)/blog/rss.xml/route";
import sitemap from "@/app/sitemap";
import { BlogCategory } from "@/lib/models/blog-category";
import { BlogPost } from "@/lib/models/blog-post";
import { connectToDatabase } from "@/lib/mongoose";

async function createPost(overrides: Record<string, unknown> = {}) {
  return BlogPost.create({
    title: "Cold email & deliverability <basics>",
    slug: "live",
    summary: "Summary with \"quotes\".",
    categorySlug: "cold-email",
    status: "PUBLISHED",
    publishedAt: new Date("2020-01-15T00:00:00Z"),
    body: "Hello",
    ...overrides,
  });
}

beforeAll(async () => {
  await connectToDatabase();
});

beforeEach(async () => {
  await Promise.all([BlogPost.deleteMany({}), BlogCategory.deleteMany({})]);
  await BlogCategory.create({ name: "Cold Email", slug: "cold-email" });
  await createPost();
  await createPost({ slug: "draft", status: "DRAFT", title: "Draft" });
  await createPost({ slug: "future", publishedAt: new Date("2099-01-01"), title: "Future" });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("sitemap blog entries", () => {
  it("includes /blog and public posts only", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toContain("http://localhost:3000/blog");
    expect(urls).toContain("http://localhost:3000/blog/live");
    expect(urls).not.toContain("http://localhost:3000/blog/draft");
    expect(urls).not.toContain("http://localhost:3000/blog/future");
  });
});

describe("GET /blog/rss.xml", () => {
  it("returns an RSS 2.0 feed of public posts with escaped text", async () => {
    const response = await rss();
    expect(response.headers.get("content-type")).toBe("application/rss+xml; charset=utf-8");
    const xml = await response.text();

    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain("<link>http://localhost:3000/blog/live</link>");
    expect(xml).toContain("<title>Cold email &amp; deliverability &lt;basics&gt;</title>");
    expect(xml).toContain("<description>Summary with &quot;quotes&quot;.</description>");
    expect(xml).toContain("<category>Cold Email</category>");
    expect(xml).toContain("<pubDate>Wed, 15 Jan 2020 00:00:00 GMT</pubDate>");
    expect(xml).not.toContain("/blog/draft");
    expect(xml).not.toContain("/blog/future");
  });
});
