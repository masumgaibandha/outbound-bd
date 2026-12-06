import "server-only";

import { SITE_CONTENT_REGISTRY, type SiteContentData, type SiteContentKey } from "@/lib/site-content/registry";
import { getSiteContentRecord } from "@/lib/site-content/repository";

/**
 * What the `/admin/content` pages show for one block: the values to edit,
 * the version the next save must name, and whether the site is on the TS
 * default, on saved values, or on the default because the saved values no
 * longer pass the schema.
 */
export type SiteContentAdminStatus = "default" | "edited" | "invalid";

export interface SiteContentAdminView<K extends SiteContentKey> {
  key: K;
  values: SiteContentData<K>;
  defaults: SiteContentData<K>;
  version: number;
  status: SiteContentAdminStatus;
  updatedAt: Date | null;
}

export async function getSiteContentAdminView<K extends SiteContentKey>(key: K): Promise<SiteContentAdminView<K>> {
  const entry = SITE_CONTENT_REGISTRY[key];
  const defaults = entry.defaults as SiteContentData<K>;
  const record = await getSiteContentRecord(key);
  if (!record) return { key, values: defaults, defaults, version: 0, status: "default", updatedAt: null };

  const parsed = entry.schema.safeParse(record.data);
  return parsed.success
    ? {
        key,
        values: parsed.data as SiteContentData<K>,
        defaults,
        version: record.version,
        status: "edited",
        updatedAt: record.updatedAt,
      }
    : { key, values: defaults, defaults, version: record.version, status: "invalid", updatedAt: record.updatedAt };
}

const updatedAtFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** "Dec 6, 2026, 2:05 PM", in the agency's own time zone (same as the rest of `/admin`). */
export function formatContentUpdatedAt(date: Date): string {
  return updatedAtFormat.format(date);
}
