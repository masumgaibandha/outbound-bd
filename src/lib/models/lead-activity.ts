import "server-only";

import { Schema, model, models, type Types } from "mongoose";

import type { InquiryStatus } from "@/lib/models/inquiry";

/**
 * One event in a lead's history (CRM, Phase 1): a stage change, a note, a
 * follow-up date, an edit, a form resubmission, a conversion to a client.
 * The lead's own creation isn't stored here — the timeline draws it from
 * the lead's `createdAt` and `source`. Its own collection rather than
 * arrays on the lead, so history can grow without bound and the dashboard
 * can query across leads. Append-only: nothing edits or deletes an entry,
 * except undoing a CSV import, which removes the leads it created along
 * with their history, and deleting a lead, which removes its history with
 * it (`src/lib/agency-admin/lead-delete.ts`).
 *
 * Replaces `Inquiry.statusHistory`/`Inquiry.notes`, which migration 0003
 * copied here (each copy carries a `migrationKey`, so re-running it never
 * duplicates an entry).
 */
export type LeadActivityType =
  | "status"
  | "note"
  | "follow-up"
  | "updated"
  | "form-resubmitted"
  | "converted"
  | "waitlist-joined"
  | "tool-report"
  /** One order from /cold-email-inboxes: its reference, inboxes, domains, totals and the prices used. */
  | "mailbox-order";

/** Website submissions that count toward the public forms' per-IP rate limit when they don't create a lead. */
export const RATE_LIMITED_ACTIVITY_TYPES: LeadActivityType[] = ["form-resubmitted", "waitlist-joined", "mailbox-order"];

/** Who caused an activity: "Masum" for anything done in the admin (older entries may hold the old Basic Auth username), or one of these for automatic entries. */
export const WEBSITE_ACTOR = "website";
export const MIGRATION_ACTOR = "migration";

export interface LeadActivityDocument {
  leadId: Types.ObjectId;
  type: LeadActivityType;
  actor: string;
  /** "status": the stage before (absent for a migrated entry, which never recorded it) and after. */
  fromStatus?: InquiryStatus;
  toStatus?: InquiryStatus;
  /** "note": the note. */
  text?: string;
  /** "follow-up": the new date; absent when the follow-up was cleared. */
  followUpAt?: Date;
  /** "updated": the fields that changed (names only, never values). */
  changedFields?: string[];
  /** "form-resubmitted"/"converted": small descriptive details, such as which form and what it said, or the client id. Never secrets. */
  details?: Record<string, string>;
  /** "form-resubmitted", "waitlist-joined" and "mailbox-order" on an existing lead only: counted by the forms' per-IP rate limit, the way a new lead document is. */
  ipAddress?: string;
  /** Set on entries a CSV import wrote (its notes, its "fill empty fields" updates), so undoing the import removes exactly those. */
  importBatchId?: string;
  /** Set only on entries copied by migration 0003: `<leadId>:<kind>:<index>`. Unique, so a re-run skips what it already copied. */
  migrationKey?: string;
  createdAt: Date;
}

const leadActivitySchema = new Schema<LeadActivityDocument>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Inquiry", required: true },
    type: { type: String, required: true },
    actor: { type: String, required: true, trim: true },
    fromStatus: { type: String },
    toStatus: { type: String },
    text: { type: String, trim: true },
    followUpAt: { type: Date },
    changedFields: { type: [String], default: undefined },
    details: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
    migrationKey: { type: String },
    importBatchId: { type: String },
    createdAt: { type: Date, required: true, default: () => new Date() },
  },
  { versionKey: false },
);

leadActivitySchema.index({ leadId: 1, createdAt: -1 });
leadActivitySchema.index({ createdAt: -1 });
leadActivitySchema.index({ ipAddress: 1, createdAt: -1 }, { sparse: true });
leadActivitySchema.index({ importBatchId: 1 }, { sparse: true });
leadActivitySchema.index(
  { migrationKey: 1 },
  { unique: true, name: "uniq_migration_key", partialFilterExpression: { migrationKey: { $exists: true } } },
);

/** Collection name: Mongoose's default for "LeadActivity", "leadactivities" (migration 0003 writes to it by that name). */
export const LeadActivity =
  models.LeadActivity ?? model<LeadActivityDocument>("LeadActivity", leadActivitySchema);
