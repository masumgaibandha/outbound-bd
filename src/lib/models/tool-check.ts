import "server-only";

import { Schema, model, models } from "mongoose";

/**
 * One free-tool result (today only the Email Deliverability Checker),
 * kept for 24 hours (TTL on `createdAt`) so the PDF report can be built
 * from exactly what the visitor saw. Also the 10-minute result cache: a
 * check for the same domain within 10 minutes returns the stored result.
 *
 * `publicId` is the id the browser sees: random, so one result can't be
 * guessed from another (Mongo ObjectIds are sequential). The PDF report is
 * only ever emailed, never downloaded, so nothing else is needed to fetch
 * a result.
 *
 * `scoringVersion` is the `SCORING_VERSION` the score was worked out
 * under; the cache only reuses results from the current version.
 */
export type ToolName = "deliverability-checker";

export interface ToolCheckDocument {
  publicId: string;
  tool: ToolName;
  domain: string;
  result: unknown;
  score: number | null;
  scoringVersion?: number;
  createdAt: Date;
}

export const TOOL_CHECK_TTL_SECONDS = 24 * 60 * 60;

const toolCheckSchema = new Schema<ToolCheckDocument>(
  {
    publicId: { type: String, required: true },
    tool: { type: String, required: true },
    domain: { type: String, required: true, lowercase: true, trim: true },
    result: { type: Schema.Types.Mixed, required: true },
    score: { type: Number, default: null },
    scoringVersion: { type: Number },
    createdAt: { type: Date, required: true, default: () => new Date() },
  },
  { versionKey: false, minimize: false },
);

toolCheckSchema.index({ publicId: 1 }, { unique: true, name: "uniq_public_id" });
toolCheckSchema.index({ tool: 1, domain: 1, createdAt: -1 });
toolCheckSchema.index({ createdAt: 1 }, { expireAfterSeconds: TOOL_CHECK_TTL_SECONDS, name: "ttl_created_at" });

export const ToolCheck = models.ToolCheck ?? model<ToolCheckDocument>("ToolCheck", toolCheckSchema);
