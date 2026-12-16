import "server-only";

import { lastNDhakaDayKeys, utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { ToolDailyCount } from "@/lib/models/tool-daily-count";
import type { ToolName } from "@/lib/models/tool-check";
import { connectToDatabase } from "@/lib/mongoose";

/**
 * Adds one check to today's (Asia/Dhaka) counter for `tool`. Never throws:
 * a counter that fails to update must not cost the visitor their result,
 * so a failure is logged and ignored.
 */
export async function recordToolCheck(tool: ToolName, now: Date = new Date()): Promise<void> {
  try {
    await connectToDatabase();
    await ToolDailyCount.updateOne(
      { tool, day: utcInstantToDhakaDateOnly(now) },
      { $inc: { checks: 1 }, $set: { updatedAt: now } },
      { upsert: true },
    );
  } catch (error) {
    console.error(
      JSON.stringify({ event: "tool_daily_count_failed", errorCode: error instanceof Error ? error.name : "UNKNOWN" }),
    );
  }
}

/** Checks per Asia/Dhaka day for the last `days` days, oldest first, every day present (0 when quiet). */
export async function getToolCheckSeries(
  tool: ToolName,
  days: number,
  now: Date = new Date(),
): Promise<{ day: string; checks: number }[]> {
  await connectToDatabase();
  const keys = lastNDhakaDayKeys(days, now);
  const rows = await ToolDailyCount.find({ tool, day: { $in: keys } })
    .select({ day: 1, checks: 1 })
    .lean<{ day: string; checks: number }[]>();
  const byDay = new Map(rows.map((row) => [row.day, row.checks]));
  return keys.map((day) => ({ day, checks: byDay.get(day) ?? 0 }));
}
