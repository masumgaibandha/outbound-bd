import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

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

describe("admin coverage", () => {
  it("lists the editable blocks in index order", () => {
    expect(SITE_CONTENT_KEYS).toEqual(["founder-stats", "testimonials", "pricing", "infrastructure"]);
  });

  it.each(SITE_CONTENT_KEYS)("%s has its own /admin/content editor page", (key) => {
    expect(existsSync(path.join(process.cwd(), "src/app/admin/(panel)/content", key, "page.tsx"))).toBe(true);
  });
});
