import "server-only";

import { unstable_cache } from "next/cache";

import {
  SITE_CONTENT_REGISTRY,
  siteContentTag,
  type SiteContentData,
  type SiteContentKey,
} from "@/lib/site-content/registry";
import { readSiteContentData } from "@/lib/site-content/repository";

/** A read slower than this counts as "database down": the page gets the TS default. */
export const SITE_CONTENT_READ_TIMEOUT_MS = 5_000;

/**
 * During `next build` no visitor is waiting, and every build worker opens
 * its own cold database connection at once (5s was not enough locally).
 * A timed-out read there would bake the TS default into a static page, so
 * the build gets far longer.
 */
export const SITE_CONTENT_BUILD_READ_TIMEOUT_MS = 30_000;

function readTimeoutMs(): number {
  return process.env.NEXT_PHASE === "phase-production-build"
    ? SITE_CONTENT_BUILD_READ_TIMEOUT_MS
    : SITE_CONTENT_READ_TIMEOUT_MS;
}

async function readWithTimeout(key: SiteContentKey): Promise<unknown> {
  const timeoutMs = readTimeoutMs();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([readSiteContentData(key), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The live value of one content block, for public pages. Never throws:
 * every failure falls back to the block's TS default.
 *
 * - No `MONGODB_URI` (component tests, a build with no database): default,
 *   without touching the database.
 * - No saved document: default.
 * - Saved document fails the block's schema: default, logged.
 * - Database error or a read slower than SITE_CONTENT_READ_TIMEOUT_MS:
 *   default, logged.
 *
 * Reads are cached with `unstable_cache` (this project does not use Cache
 * Components), tagged `site-content:<key>`. A save or reset from
 * `/admin/content` calls `updateTag()` on that tag and `revalidatePath()`
 * on the block's pages. Failed reads are not cached, so the next request
 * tries again.
 *
 * Caveat: a static page built while the database is unreachable keeps the
 * TS default until that page is next revalidated (a save, or a deploy).
 */
export async function getSiteContent<K extends SiteContentKey>(key: K): Promise<SiteContentData<K>> {
  const entry = SITE_CONTENT_REGISTRY[key];
  const defaults = entry.defaults as SiteContentData<K>;
  if (!process.env.MONGODB_URI) return defaults;

  let stored: unknown;
  try {
    stored = await unstable_cache(() => readWithTimeout(key), ["site-content", key], {
      tags: [siteContentTag(key)],
    })();
  } catch (error) {
    console.error(`[site-content] Could not read "${key}", showing the built-in default.`, error);
    return defaults;
  }

  if (stored === null || stored === undefined) return defaults;

  const parsed = entry.schema.safeParse(stored);
  if (!parsed.success) {
    console.error(`[site-content] Saved "${key}" is invalid, showing the built-in default.`, parsed.error.issues);
    return defaults;
  }
  return parsed.data as SiteContentData<K>;
}
