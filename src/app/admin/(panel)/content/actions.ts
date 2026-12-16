"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import { FOUNDER_STATS_FIELDS, type FounderStatsContent } from "@/lib/site-content/founder-stats";
import type { InfrastructureContent } from "@/lib/site-content/infrastructure";
import type { PricingContent } from "@/lib/site-content/pricing";
import type { TestimonialsContent } from "@/lib/site-content/testimonials";
import {
  SITE_CONTENT_REGISTRY,
  isSiteContentKey,
  siteContentTag,
  type SiteContentData,
  type SiteContentKey,
} from "@/lib/site-content/registry";
import { resetSiteContent, saveSiteContent } from "@/lib/site-content/repository";

/*
 * Every action here calls `authorizeAgencyAdminAction()` first (sign-in
 * session + same-origin check, shared with leads/clients/payments/blog). Nothing
 * below that check runs for an unauthorized or cross-origin caller.
 *
 * Each save or reset names the version the editor loaded. If another tab
 * saved in between, the write is refused ("conflict") instead of silently
 * overwriting it.
 */

export type SiteContentActionResult<T> =
  | { ok: true; message: string; version: number; values: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

const CONFLICT_MESSAGE =
  "Someone saved this content after you opened the page. Reload to see the latest values, then make your change again.";

const versionSchema = z.coerce.number().int().min(0);

/** Refreshes the cached block and every page that shows it, plus the admin pages. */
function refreshBlock(key: SiteContentKey) {
  updateTag(siteContentTag(key));
  for (const path of SITE_CONTENT_REGISTRY[key].paths) revalidatePath(path);
  revalidatePath("/admin/content");
  revalidatePath(`/admin/content/${key}`);
}

async function saveBlock<K extends SiteContentKey>(
  key: K,
  input: unknown,
  versionInput: unknown,
): Promise<SiteContentActionResult<SiteContentData<K>>> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const version = versionSchema.safeParse(versionInput);
  if (!version.success) return { ok: false, message: "Invalid version. Reload the page and try again." };

  const parsed = SITE_CONTENT_REGISTRY[key].schema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    // Keyed by the field's path, e.g. "upworkJobs" or "items.2.quote".
    for (const issue of parsed.error.issues) {
      const field = issue.path.map(String).join(".");
      if (field && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    if (Object.keys(fieldErrors).length === 0) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid content. Reload the page and try again." };
    }
    return { ok: false, message: "Fix the highlighted fields, then save again.", fieldErrors };
  }

  const result = await saveSiteContent(key, parsed.data, version.data);
  if (!result.ok) return { ok: false, message: CONFLICT_MESSAGE };

  refreshBlock(key);
  return { ok: true, message: "Saved. The live pages now show these values.", version: result.version, values: parsed.data as SiteContentData<K> };
}

export async function saveFounderStatsAction(formData: FormData): Promise<SiteContentActionResult<FounderStatsContent>> {
  // An unchecked checkbox sends nothing, so a missing one is "false" (not the default).
  const input = Object.fromEntries(
    FOUNDER_STATS_FIELDS.map((field) => [field.name, formData.get(field.name) ?? (field.kind === "checkbox" ? "false" : "")]),
  );
  return saveBlock("founder-stats", input, formData.get("version"));
}

/** List editors send the whole block as JSON in one `content` field. */
function parseJsonField(formData: FormData): unknown {
  const raw = formData.get("content");
  if (typeof raw !== "string") return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export async function saveTestimonialsAction(formData: FormData): Promise<SiteContentActionResult<TestimonialsContent>> {
  return saveBlock("testimonials", parseJsonField(formData), formData.get("version"));
}

/** Prices arrive as integer cents: the editor converts dollars with dollarsStringToCents(). */
export async function savePricingAction(formData: FormData): Promise<SiteContentActionResult<PricingContent>> {
  return saveBlock("pricing", parseJsonField(formData), formData.get("version"));
}

/** Prices arrive as integer cents, like pricing. */
export async function saveInfrastructureAction(
  formData: FormData,
): Promise<SiteContentActionResult<InfrastructureContent>> {
  return saveBlock("infrastructure", parseJsonField(formData), formData.get("version"));
}

/** Deletes the saved block so the site shows its TS default again. */
export async function resetSiteContentAction(
  key: string,
  expectedVersion: number,
): Promise<SiteContentActionResult<SiteContentData<SiteContentKey>>> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  if (!isSiteContentKey(key)) return { ok: false, message: "Unknown content block." };
  const version = versionSchema.safeParse(expectedVersion);
  if (!version.success) return { ok: false, message: "Invalid version. Reload the page and try again." };

  const result = await resetSiteContent(key, version.data);
  if (!result.ok) return { ok: false, message: CONFLICT_MESSAGE };

  refreshBlock(key);
  return {
    ok: true,
    message: "Reset. The live pages now show the built-in defaults.",
    version: 0,
    values: SITE_CONTENT_REGISTRY[key].defaults,
  };
}
