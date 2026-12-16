import "server-only";

import { Schema, model, models } from "mongoose";

import type { ToolName } from "@/lib/models/tool-check";

/**
 * How many checks a free tool ran on one Asia/Dhaka day. `ToolCheck`
 * results expire after 24 hours, so they can't be counted over a week;
 * this tiny document per tool per day can. It holds a number only: no
 * domain, IP or anything else about the visitor.
 */
export interface ToolDailyCountDocument {
  tool: ToolName;
  /** "YYYY-MM-DD", Asia/Dhaka. */
  day: string;
  checks: number;
  updatedAt: Date;
}

const toolDailyCountSchema = new Schema<ToolDailyCountDocument>(
  {
    tool: { type: String, required: true },
    day: { type: String, required: true },
    checks: { type: Number, required: true, default: 0 },
    updatedAt: { type: Date, required: true, default: () => new Date() },
  },
  { versionKey: false },
);

toolDailyCountSchema.index({ tool: 1, day: 1 }, { unique: true, name: "uniq_tool_day" });

export const ToolDailyCount =
  models.ToolDailyCount ?? model<ToolDailyCountDocument>("ToolDailyCount", toolDailyCountSchema);
