import "server-only";

import { randomBytes } from "node:crypto";

import { ToolCheck, type ToolCheckDocument, type ToolName } from "@/lib/models/tool-check";
import { connectToDatabase } from "@/lib/mongoose";
import { SCORING_VERSION, type DeliverabilityResult } from "@/lib/tools/deliverability/result";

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
  createdAt: Date;
}

type LeanToolCheck = Pick<ToolCheckDocument, "publicId" | "result" | "createdAt">;

function toStored(doc: LeanToolCheck): StoredDeliverabilityCheck {
  return {
    publicId: doc.publicId,
    result: doc.result as DeliverabilityResult,
    createdAt: doc.createdAt,
  };
}

const TOOL: ToolName = "deliverability-checker";

/**
 * The newest stored result for `domain` from the last 10 minutes, if any,
 * and only if it was scored under the current `SCORING_VERSION`: an older
 * one is checked again rather than shown with its old score.
 */
export async function findCachedCheck(domain: string, now = new Date()): Promise<StoredDeliverabilityCheck | null> {
  await connectToDatabase();
  const doc = await ToolCheck.findOne({
    tool: TOOL,
    domain,
    scoringVersion: SCORING_VERSION,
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
    scoringVersion: SCORING_VERSION,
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
