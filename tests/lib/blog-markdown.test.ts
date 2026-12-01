import { describe, expect, it } from "vitest";

import { readingMinutes, renderMarkdown } from "@/lib/blog/markdown";
import { slugify } from "@/lib/blog/slug";
import { blogPostInputSchema, parseCategoryParam } from "@/lib/blog/validation";

describe("renderMarkdown", () => {
  it("renders GitHub-flavoured Markdown", () => {
    const html = renderMarkdown("Some **bold** text.\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<li>one</li>");
    expect(html).toContain("<table>");
  });

  it("drops raw HTML, including script tags and event handlers", () => {
    const html = renderMarkdown('Hi <script>alert(1)</script>\n\n<img src="x" onerror="alert(1)">\n\n<iframe src="https://evil.example"></iframe>');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("<iframe");
  });

  it("strips javascript: URLs from links and images", () => {
    const html = renderMarkdown("[click](javascript:alert(1)) ![x](javascript:alert(2))");
    expect(html).not.toMatch(/javascript:/i);
  });

  it("gives headings ids and a # anchor link, and demotes # to h2", () => {
    const html = renderMarkdown("# Big idea\n\n## Why cold email works\n\n### Step one");
    expect(html).not.toContain("<h1");
    expect(html).toContain('<h2 id="big-idea">');
    expect(html).toContain('<h2 id="why-cold-email-works">');
    expect(html).toContain('href="#why-cold-email-works"');
    expect(html).toContain('<h3 id="step-one">');
    expect(html).toContain('class="heading-anchor"');
  });

  it("lazy-loads images and opens external links safely", () => {
    const html = renderMarkdown("![Chart](https://example.com/a.png)\n\n[Site](https://example.com) [Local](/pricing)");
    expect(html).toContain('loading="lazy"');
    expect(html).toMatch(/<a href="https:\/\/example.com" target="_blank" rel="noopener noreferrer">Site<\/a>/);
    expect(html).toContain('<a href="/pricing">Local</a>');
  });
});

describe("readingMinutes", () => {
  it("is at least 1 and grows with word count, ignoring URLs", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes(Array(450).fill("word").join(" "))).toBe(2);
    expect(readingMinutes(`[label](https://example.com/${"x".repeat(5000)})`)).toBe(1);
  });
});

describe("slugify", () => {
  it("makes a clean URL slug", () => {
    expect(slugify("  Cold Email: 7 Rules (That Work!) ")).toBe("cold-email-7-rules-that-work");
    expect(slugify("Café & Crème")).toBe("cafe-and-creme");
    expect(slugify("!!!")).toBe("");
  });

  it("cuts long titles at a word boundary", () => {
    const slug = slugify("word ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("blogPostInputSchema", () => {
  const valid = {
    title: "Hello",
    slug: "hello",
    summary: "A summary.",
    categorySlug: "cold-email",
    status: "DRAFT",
    publishedOn: "2026-12-01",
    body: "Body",
  };

  it("accepts a valid post and turns empty optional fields into undefined", () => {
    const parsed = blogPostInputSchema.parse({ ...valid, coverImageUrl: "", metaTitle: "  " });
    expect(parsed.coverImageUrl).toBeUndefined();
    expect(parsed.metaTitle).toBeUndefined();
  });

  it("rejects a summary over 160 characters", () => {
    const result = blogPostInputSchema.safeParse({ ...valid, summary: "x".repeat(161) });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed slug, an http image URL and a bad date", () => {
    expect(blogPostInputSchema.safeParse({ ...valid, slug: "Bad Slug" }).success).toBe(false);
    expect(blogPostInputSchema.safeParse({ ...valid, coverImageUrl: "http://example.com/a.png" }).success).toBe(false);
    expect(blogPostInputSchema.safeParse({ ...valid, coverImageUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(blogPostInputSchema.safeParse({ ...valid, publishedOn: "2026-13-40" }).success).toBe(false);
  });

  it("only accepts a valid category filter", () => {
    expect(parseCategoryParam("cold-email")).toBe("cold-email");
    expect(parseCategoryParam("<script>")).toBeUndefined();
    expect(parseCategoryParam(undefined)).toBeUndefined();
  });
});
