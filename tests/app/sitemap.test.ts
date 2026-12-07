import "../helpers/test-public-env";

import { describe, expect, it, vi } from "vitest";

import sitemap from "@/app/sitemap";

const REMOVED_PATH_FRAGMENTS = [
  "/dashboard",
  "/admin",
  "/sign-in",
  "/sign-up",
  "/order",
  "/api/auth",
  "/api/orders",
  "/api/payments",
  "/api/payment-methods",
  "/api/admin",
];

// Blog posts come from the database; the blog-specific sitemap entries are
// covered in tests/app/blog-sitemap-rss.test.ts.
vi.mock("@/lib/blog/posts-repository", () => ({ listPublishedPosts: vi.fn(async () => []) }));

const entries = await sitemap();

describe("sitemap", () => {
  const urls = entries.map((entry) => entry.url);

  it("excludes every removed auth/dashboard/order/payment route", () => {
    for (const fragment of REMOVED_PATH_FRAGMENTS) {
      const offending = urls.filter((url) => url.includes(fragment));
      expect(offending).toEqual([]);
    }
  });

  it("includes the current public agency pages", () => {
    for (const path of [
      "/",
      "/about",
      "/about/founder",
      "/services",
      "/how-it-works",
      "/results",
      "/case-studies",
      "/case-studies/us-sporting-goods-cold-email",
      "/pricing",
      "/testimonials",
      "/faq",
      "/contact",
      "/privacy-policy",
      "/terms-of-service",
      "/tools",
      "/tools/email-deliverability-checker",
    ]) {
      expect(urls).toContain(`http://localhost:3000${path}`);
    }
  });

  it("includes both paid-traffic landing pages but neither thank-you page", () => {
    expect(urls).toContain("http://localhost:3000/agencies");
    expect(urls).toContain("http://localhost:3000/cold-email");
    expect(urls.filter((url) => url.includes("thank-you"))).toEqual([]);
  });

  it("includes every named service page", () => {
    for (const slug of [
      "cold-email-outreach",
      "lead-generation",
      "email-infrastructure",
      "email-deliverability",
      "linkedin-outreach",
    ]) {
      expect(urls).toContain(`http://localhost:3000/services/${slug}`);
    }
  });
});
