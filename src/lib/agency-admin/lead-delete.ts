import "server-only";

import { Types } from "mongoose";

import { Client } from "@/lib/models/client";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { LeadImportBatch } from "@/lib/models/lead-import-batch";
import { connectToDatabase } from "@/lib/mongoose";

/**
 * Deleting leads for good, from the lead page or the Leads table's bulk
 * actions. A lead takes with it everything that only belongs to it:
 *
 * - its timeline (`LeadActivity`: stage changes, notes, follow-ups, form
 *   resubmissions, inbox orders, free-tool reports), and
 * - its entry in any CSV import's `filled` list, so undoing that import
 *   never reaches for a lead that is gone.
 *
 * The legacy `statusHistory`/`notes` arrays live on the lead itself and go
 * with it. An import batch itself stays: it is a record of the import,
 * shared by every lead it touched, and holds counts only.
 *
 * A lead that was converted to a client (a `Client` with this
 * `sourceInquiryId`) is never deleted: the client keeps its link to where
 * it came from. Callers get it back in `converted` and report it.
 *
 * The timeline goes first and the lead last, so an interrupted delete can
 * leave a lead without its history (deleting it again finishes the job)
 * but never history without a lead.
 */
export interface DeleteLeadsResult {
  /** Leads removed. */
  deleted: number;
  /** Ids skipped because a client was made from them. */
  converted: string[];
  /** Ids that matched no lead (already deleted). */
  missing: number;
}

/** The ids in `ids` that a client was made from. `ids` must already be validated. */
export async function findConvertedLeadIds(ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  await connectToDatabase();
  const converted = await Client.distinct("sourceInquiryId", { sourceInquiryId: { $in: ids } });
  return converted.map(String);
}

/** `ids` must already be validated (`leadIdSchema` / `leadIdListSchema`). */
export async function deleteLeads(ids: string[]): Promise<DeleteLeadsResult> {
  await connectToDatabase();
  const unique = [...new Set(ids)];

  const existing = (await Inquiry.find({ _id: { $in: unique } }, { _id: 1 }).lean<{ _id: Types.ObjectId }[]>()).map(
    (lead) => String(lead._id),
  );
  const converted = new Set(await findConvertedLeadIds(existing));
  const removable = existing.filter((id) => !converted.has(id)).map((id) => new Types.ObjectId(id));

  if (removable.length > 0) {
    await LeadActivity.deleteMany({ leadId: { $in: removable } });
    await LeadImportBatch.updateMany(
      { "filled.leadId": { $in: removable } },
      { $pull: { filled: { leadId: { $in: removable } } } },
    );
  }
  const { deletedCount } =
    removable.length > 0 ? await Inquiry.deleteMany({ _id: { $in: removable } }) : { deletedCount: 0 };

  return {
    deleted: deletedCount,
    converted: [...converted],
    missing: unique.length - existing.length,
  };
}
