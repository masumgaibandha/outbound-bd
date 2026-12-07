import "server-only";

import { randomBytes, timingSafeEqual } from "node:crypto";

import { ToolCheck, type ToolCheckDocument, type ToolName } from "@/lib/models/tool-check";
import { connectToDatabase } from "@/lib/mongoose";
import type { DeliverabilityResult } from "@/lib/tools/deliverability/result";

/** A domain checked again within this window gets the stored result instead of new lookups. */
export const RESULT_CACHE_MS = 10 * 60 * 1000;

const PUBLIC_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export function isPublicIdShape(value: unknown): value is string {
  return typeof value === "string" && PUBLIC_ID_PATTERN.test(value);
}

function randomId(bytes: number): string {
  return randomBytes(bytes).toString("base64url");
}

export interface StoredDeliverabilityCheck {
  publicId: string;
  result: DeliverabilityResult;
  downloadToken?: string;
  createdAt: Date;
}

type LeanToolCheck = Pick<ToolCheckDocument, "publicId" | "result" | "downloadToken" | "createdAt">;

function toStored(doc: LeanToolCheck): StoredDeliverabilityCheck {
  return {
    publicId: doc.publicId,
    result: doc.result as DeliverabilityResult,
    downloadToken: doc.downloadToken,
    createdAt: doc.createdAt,
  };
}

const TOOL: ToolName = "deliverability-checker";

/** The newest stored result for `domain` from the last 10 minutes, if any. */
export async function findCachedCheck(domain: string, now = new Date()): Promise<StoredDeliverabilityCheck | null> {
  await connectToDatabase();
  const doc = await ToolCheck.findOne({
    tool: TOOL,
    domain,
    createdAt: { $gte: new Date(now.getTime() - RESULT_CACHE_MS) },
  })
    .sort({ createdAt: -1 })
    .lean<LeanToolCheck | null>();
  return doc ? toStored(doc) : null;
}

export async function saveCheck(result: DeliverabilityResult, now = new Date()): Promise<StoredDeliverabilityCheck> {
  await connectToDatabase();
  const created = await ToolCheck.create({
    publicId: randomId(16),
    tool: TOOL,
    domain: result.domain,
    result,
    score: result.score,
    createdAt: now,
  });
  return toStored(created.toObject() as LeanToolCheck);
}

/** `null` when the id is unknown or the result has expired (24 hours). */
export async function findCheckByPublicId(publicId: string): Promise<StoredDeliverabilityCheck | null> {
  if (!isPublicIdShape(publicId)) return null;
  await connectToDatabase();
  const doc = await ToolCheck.findOne({ publicId, tool: TOOL }).lean<LeanToolCheck | null>();
  return doc ? toStored(doc) : null;
}

/** The result's download token, created the first time a report is requested. */
export async function ensureDownloadToken(publicId: string): Promise<string | null> {
  await connectToDatabase();
  const token = randomId(24);
  const updated = await ToolCheck.findOneAndUpdate(
    { publicId, tool: TOOL, downloadToken: { $exists: false } },
    { $set: { downloadToken: token } },
    { returnDocument: "after", projection: { downloadToken: 1 } },
  ).lean<{ downloadToken?: string } | null>();
  if (updated?.downloadToken) return updated.downloadToken;
  const existing = await ToolCheck.findOne({ publicId, tool: TOOL }, { downloadToken: 1 }).lean<{ downloadToken?: string } | null>();
  return existing?.downloadToken ?? null;
}

export function downloadTokenMatches(expected: string | undefined, given: unknown): boolean {
  if (!expected || typeof given !== "string") return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
