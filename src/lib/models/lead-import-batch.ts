import "server-only";

import { Schema, model, models, type Types } from "mongoose";

import type { ImportCounts } from "@/lib/agency-admin/lead-import";

/**
 * One CSV import into the CRM: what file, which channel, who ran it, what
 * happened to each row (counts only, never row contents), and what undo
 * needs. Leads it created carry its id in `Inquiry.importBatchId`; notes
 * and "fill empty fields" updates it wrote carry it in
 * `LeadActivity.importBatchId`. `filled` records which fields it set on
 * existing leads and to what, so undo can clear them only where they still
 * hold the imported value.
 */
export interface LeadImportFilledLead {
  leadId: Types.ObjectId;
  values: Record<string, string>;
}

export interface LeadImportBatchDocument {
  fileName: string;
  channel: string;
  actor: string;
  counts: ImportCounts;
  createdCount: number;
  filledCount: number;
  filled: LeadImportFilledLead[];
  createdAt: Date;
  undoneAt?: Date;
  undoneBy?: string;
  /** Leads undo removed, and leads it kept because someone had worked on them since. */
  undoRemovedCount?: number;
  undoKeptCount?: number;
}

const filledSchema = new Schema<LeadImportFilledLead>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Inquiry", required: true },
    values: { type: Schema.Types.Mixed, required: true },
  },
  { _id: false },
);

const leadImportBatchSchema = new Schema<LeadImportBatchDocument>(
  {
    fileName: { type: String, required: true, trim: true },
    channel: { type: String, required: true },
    actor: { type: String, required: true },
    counts: { type: Schema.Types.Mixed, required: true },
    createdCount: { type: Number, required: true, default: 0 },
    filledCount: { type: Number, required: true, default: 0 },
    filled: { type: [filledSchema], default: [] },
    createdAt: { type: Date, required: true, default: () => new Date() },
    undoneAt: { type: Date },
    undoneBy: { type: String },
    undoRemovedCount: { type: Number },
    undoKeptCount: { type: Number },
  },
  { versionKey: false },
);

leadImportBatchSchema.index({ createdAt: -1 });

export const LeadImportBatch =
  models.LeadImportBatch ??
  model<LeadImportBatchDocument>("LeadImportBatch", leadImportBatchSchema);
