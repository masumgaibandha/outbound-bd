import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { founderStats, founderUpwork } from "@/components/public/founder-stats";
import {
  FOUNDER_STATS_DEFAULT,
  FOUNDER_STATS_FIELDS,
  founderStatsContentSchema,
  founderStatsList,
  upworkJobSuccessLabel,
} from "@/lib/site-content/founder-stats";
import {
  SITE_CONTENT_KEYS,
  SITE_CONTENT_REGISTRY,
  isSiteContentKey,
  siteContentTag,
} from "@/lib/site-content/registry";

describe("site content registry", () => {
  it("every block's TS default passes its own schema", () => {
    for (const key of SITE_CONTENT_KEYS) {
      const entry = SITE_CONTENT_REGISTRY[key];
      expect(entry.schema.safeParse(entry.defaults).success, key).toBe(true);
      expect(entry.paths.length, key).toBeGreaterThan(0);
      for (const path of entry.paths) expect(path.startsWith("/"), path).toBe(true);
    }
  });

  it("recognises only registered keys and tags them per key", () => {
    expect(isSiteContentKey("founder-stats")).toBe(true);
    expect(isSiteContentKey("toString")).toBe(false);
    expect(isSiteContentKey("nope")).toBe(false);
    expect(isSiteContentKey(undefined)).toBe(false);
    expect(siteContentTag("founder-stats")).toBe("site-content:founder-stats");
  });
});

describe("founder-stats block", () => {
  it("defaults to exactly what founder-stats.ts says", () => {
    expect(founderStatsList(FOUNDER_STATS_DEFAULT)).toEqual(founderStats);
    expect(FOUNDER_STATS_DEFAULT.upworkJobSuccess).toBe(founderUpwork.jobSuccess);
    expect(upworkJobSuccessLabel(FOUNDER_STATS_DEFAULT)).toBe("100% Job Success");
  });

  it("has one editor field per schema key", () => {
    expect(FOUNDER_STATS_FIELDS.map((field) => field.name).sort()).toEqual(
      Object.keys(founderStatsContentSchema.shape).sort(),
    );
  });

  it("accepts real figures and trims them", () => {
    const parsed = founderStatsContentSchema.parse({
      yearsOfExperience: " 11+ ",
      upworkJobs: "300",
      upworkHours: "23,500+",
      upworkJobSuccess: "98%",
    });
    expect(parsed).toEqual({ yearsOfExperience: "11+", upworkJobs: "300", upworkHours: "23,500+", upworkJobSuccess: "98%" });
  });

  it.each([
    ["empty value", { upworkJobs: "" }],
    ["words", { upworkJobs: "lots" }],
    ["a dash", { upworkHours: "22,000-23,000" }],
    ["markup", { upworkJobs: "<b>1</b>" }],
    ["too long", { upworkHours: "1".repeat(21) }],
    ["percent over 100", { upworkJobSuccess: "101%" }],
    ["percent without %", { upworkJobSuccess: "100" }],
    ["unknown field", { earnings: "$100K+" }],
  ])("rejects %s", (_name, override) => {
    expect(founderStatsContentSchema.safeParse({ ...FOUNDER_STATS_DEFAULT, ...override }).success).toBe(false);
  });

  it("rejects a missing field", () => {
    const rest: Partial<typeof FOUNDER_STATS_DEFAULT> = { ...FOUNDER_STATS_DEFAULT };
    delete rest.upworkHours;
    expect(founderStatsContentSchema.safeParse(rest).success).toBe(false);
  });
});

describe("admin coverage", () => {
  it("lists the editable blocks in index order", () => {
    expect(SITE_CONTENT_KEYS).toEqual(["founder-stats", "testimonials", "pricing"]);
  });

  it.each(SITE_CONTENT_KEYS)("%s has its own /admin/content editor page", (key) => {
    expect(existsSync(path.join(process.cwd(), "src/app/admin/content", key, "page.tsx"))).toBe(true);
  });
});
