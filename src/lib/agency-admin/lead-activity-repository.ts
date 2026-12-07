import "server-only";

import type { Types } from "mongoose";

import type { InquiryStatus } from "@/lib/models/inquiry";
import { LeadActivity, type LeadActivityDocument, type LeadActivityType } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";

/** One timeline entry, as the lead detail page shows it. */
export interface LeadActivityView {
  id: string;
  type: LeadActivityType;
  actor: string;
  fromStatus?: InquiryStatus;
  toStatus?: InquiryStatus;
  text?: string;
  followUpAt?: Date;
  changedFields?: string[];
  details?: Record<string, string>;
  createdAt: Date;
}

export type NewLeadActivity = Omit<LeadActivityDocument, "createdAt" | "leadId" | "migrationKey"> & {
  leadId: string | Types.ObjectId;
  createdAt?: Date;
};

/** Appends one entry to a lead's history. Requires the lead to exist — callers check first. */
export async function recordLeadActivity(entry: NewLeadActivity): Promise<void> {
  await connectToDatabase();
  await LeadActivity.create(entry);
}

/** Appends several entries at once (CSV import). */
export async function recordLeadActivities(entries: NewLeadActivity[]): Promise<void> {
  if (entries.length === 0) return;
  await connectToDatabase();
  await LeadActivity.insertMany(entries, { ordered: false });
}

const MAX_TIMELINE_ENTRIES = 500;

/** A lead's history, newest first. */
export async function listLeadActivity(leadId: string): Promise<LeadActivityView[]> {
  await connectToDatabase();
  const rows = await LeadActivity.find({ leadId })
    .sort({ createdAt: -1, _id: -1 })
    .limit(MAX_TIMELINE_ENTRIES)
    .lean<(LeadActivityDocument & { _id: unknown })[]>();
  return rows.map((row) => ({
    id: String(row._id),
    type: row.type,
    actor: row.actor,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    text: row.text,
    followUpAt: row.followUpAt,
    changedFields: row.changedFields,
    details: row.details,
    createdAt: row.createdAt,
  }));
}
