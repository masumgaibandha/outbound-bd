import "server-only";

import { SiteContent, type SiteContentDocument } from "@/lib/models/site-content";
import { connectToDatabase } from "@/lib/mongoose";
import type { SiteContentKey } from "@/lib/site-content/registry";

/*
 * Every SiteContent database query lives here. Public pages never call this
 * directly: they go through `getSiteContent()`, which caches, validates and
 * falls back to the TS default. The admin editor reads and writes through
 * the functions below, uncached.
 *
 * Versions: 0 means "no saved document, the TS default is live". A saved
 * document starts at version 1. Every save and reset names the version it
 * was based on and fails with "conflict" if that is no longer current.
 */

export interface SiteContentRecord {
  data: unknown;
  version: number;
  updatedAt: Date;
}

export type SiteContentWriteResult = { ok: true; version: number } | { ok: false; reason: "conflict" };

type LeanSiteContent = Pick<SiteContentDocument, "data" | "version" | "updatedAt">;

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === 11000;
}

/** The saved block's raw data, or `null` when none is saved. Not validated here. */
export async function readSiteContentData(key: SiteContentKey): Promise<unknown> {
  await connectToDatabase();
  const doc = await SiteContent.findOne({ key }, { data: 1 }).lean<Pick<SiteContentDocument, "data">>();
  return doc ? doc.data : null;
}

/** For the admin editor: the saved block with its version, or `null` when none is saved. */
export async function getSiteContentRecord(key: SiteContentKey): Promise<SiteContentRecord | null> {
  await connectToDatabase();
  const doc = await SiteContent.findOne({ key }, { data: 1, version: 1, updatedAt: 1 }).lean<LeanSiteContent>();
  return doc ? { data: doc.data, version: doc.version, updatedAt: doc.updatedAt } : null;
}

/** Saves already-validated data, if `expectedVersion` is still current. */
export async function saveSiteContent(
  key: SiteContentKey,
  data: unknown,
  expectedVersion: number,
): Promise<SiteContentWriteResult> {
  await connectToDatabase();

  if (expectedVersion === 0) {
    try {
      await SiteContent.create({ key, data, version: 1 });
      return { ok: true, version: 1 };
    } catch (error) {
      // Someone else saved this block first.
      if (isDuplicateKeyError(error)) return { ok: false, reason: "conflict" };
      throw error;
    }
  }

  const updated = await SiteContent.findOneAndUpdate(
    { key, version: expectedVersion },
    { $set: { data }, $inc: { version: 1 } },
    { returnDocument: "after", projection: { version: 1 } },
  ).lean<Pick<SiteContentDocument, "version">>();
  return updated ? { ok: true, version: updated.version } : { ok: false, reason: "conflict" };
}

/** Deletes the saved block (back to the TS default), if `expectedVersion` is still current. */
export async function resetSiteContent(key: SiteContentKey, expectedVersion: number): Promise<SiteContentWriteResult> {
  await connectToDatabase();

  if (expectedVersion === 0) {
    // Already on the default, unless someone saved in the meantime.
    const exists = await SiteContent.exists({ key });
    return exists ? { ok: false, reason: "conflict" } : { ok: true, version: 0 };
  }

  const { deletedCount } = await SiteContent.deleteOne({ key, version: expectedVersion });
  return deletedCount === 1 ? { ok: true, version: 0 } : { ok: false, reason: "conflict" };
}
