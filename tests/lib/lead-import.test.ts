// Must be the first import — sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts / the models / the repository are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import type { ImportRequest } from "@/lib/agency-admin/lead-import";
import { commitLeadImport, listImportBatches, previewLeadImport, undoLeadImport } from "@/lib/agency-admin/lead-import-repository";
import { Client } from "@/lib/models/client";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { LeadImportBatch } from "@/lib/models/lead-import-batch";
import { connectToDatabase } from "@/lib/mongoose";

beforeAll(async () => {
  await connectToDatabase();
});

afterEach(async () => {
  await Promise.all([
    Inquiry.deleteMany({}),
    LeadActivity.deleteMany({}),
    LeadImportBatch.deleteMany({}),
    Client.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

function request(rows: ImportRequest["rows"], overrides: Partial<ImportRequest> = {}): ImportRequest {
  return { fileName: "leads.csv", channel: "cold-email", onEmailDuplicate: "skip", skipDomainDuplicates: true, rows, ...overrides };
}

async function existingLead(overrides: Record<string, unknown> = {}) {
  return Inquiry.create({ source: "contact", channel: "website-form", name: "Existing", email: "old@acme.com", domain: "acme.com", status: "CONTACTED", ...overrides });
}

describe("previewLeadImport (dry run)", () => {
  it("classifies every row and writes nothing", async () => {
    await existingLead();
    const preview = await previewLeadImport(
      request([
        { email: "new@beta.io", firstName: "Nia", lastName: "Bell", website: "beta.io" },
        { email: "OLD@acme.com", name: "Same email" },
        { email: "someone@acme.com", name: "Same company" },
        { email: "new@beta.io", name: "Repeated" },
        { email: "not-an-email", name: "Broken" },
        { name: "No email" },
        { email: "free@gmail.com", name: "Free mailbox", stage: "Interested" },
      ]),
    );

    expect(preview.counts).toEqual({
      new: 2,
      "fill-empty": 0,
      "duplicate-email": 1,
      "duplicate-domain": 1,
      "duplicate-in-file": 1,
      invalid: 2,
    });
    expect(preview.totalRows).toBe(7);
    const byRow = new Map(preview.rows.map((row) => [row.row, row]));
    expect(byRow.get(1)).toMatchObject({ outcome: "new", name: "Nia Bell" });
    expect(byRow.get(2)?.existingLeadId).toBeDefined();
    expect(byRow.get(6)).toMatchObject({ outcome: "invalid", reason: "No email" });
    expect(byRow.get(7)?.reason).toContain("imports as New");
    // Rows that need a look come first.
    expect(preview.rows[0].outcome).not.toBe("new");

    expect(await Inquiry.countDocuments({})).toBe(1);
    expect(await LeadImportBatch.countDocuments({})).toBe(0);
  });

  it("imports same-company people when that option is off", async () => {
    await existingLead();
    const preview = await previewLeadImport(request([{ email: "someone@acme.com" }], { skipDomainDuplicates: false }));
    expect(preview.counts.new).toBe(1);
  });
});

describe("commitLeadImport", () => {
  it("creates leads with the batch's channel, stage, domain and notes", async () => {
    const result = await commitLeadImport(
      request([
        { email: "a@beta.io", name: "Ann", company: "Beta", stage: "Replied", note: "Warm intro from Sam." },
        { email: "b@gamma.co", name: "Bo", website: "https://www.gamma.co/about" },
      ], { channel: "linkedin" }),
      "qa-admin",
    );

    expect(result).toMatchObject({ createdCount: 2, filledCount: 0 });
    const ann = await Inquiry.findOne({ email: "a@beta.io" }).lean();
    expect(ann).toMatchObject({
      source: "import",
      channel: "linkedin",
      status: "REPLIED",
      domain: "beta.io",
      importBatchId: result.batchId,
    });
    expect((await Inquiry.findOne({ email: "b@gamma.co" }).lean())?.domain).toBe("gamma.co");
    expect(await LeadActivity.findOne({ leadId: ann?._id }).lean()).toMatchObject({
      type: "note",
      actor: "qa-admin",
      text: "Warm intro from Sam.",
      importBatchId: result.batchId,
    });

    const [batch] = await listImportBatches();
    expect(batch).toMatchObject({ fileName: "leads.csv", actor: "qa-admin", createdCount: 2, skippedCount: 0 });
  });

  it("fills only empty fields on an existing lead and records the edit", async () => {
    const lead = await existingLead({ company: "Acme" });
    const result = await commitLeadImport(
      request([{ email: "old@acme.com", company: "Other name", website: "acme.com", note: "Met at a meetup." }], {
        onEmailDuplicate: "fill-empty",
      }),
      "qa-admin",
    );

    expect(result).toMatchObject({ createdCount: 0, filledCount: 1 });
    const fresh = await Inquiry.findById(lead._id).lean();
    expect(fresh).toMatchObject({ company: "Acme", website: "https://acme.com", status: "CONTACTED" });
    const history = await LeadActivity.find({ leadId: lead._id }).lean();
    expect(history.map((entry) => entry.type).sort()).toEqual(["note", "updated"]);
    expect(history.find((entry) => entry.type === "updated")?.changedFields).toEqual(["website"]);
  });
});

describe("undoLeadImport", () => {
  it("removes untouched leads and their history, keeps worked-on ones, and clears filled fields", async () => {
    const existing = await existingLead({ company: "Acme" });
    const { batchId } = await commitLeadImport(
      request(
        [
          { email: "untouched@beta.io", name: "Untouched", note: "From the list" },
          { email: "worked@gamma.co", name: "Worked on" },
          { email: "converted@delta.co", name: "Converted" },
          { email: "old@acme.com", website: "acme.com", note: "Import note" },
        ],
        { onEmailDuplicate: "fill-empty" },
      ),
      "qa-admin",
    );

    const worked = await Inquiry.findOne({ email: "worked@gamma.co" });
    await LeadActivity.create({ leadId: worked!._id, type: "note", actor: "qa-admin", text: "Called them" });
    const converted = await Inquiry.findOne({ email: "converted@delta.co" });
    await Client.collection.insertOne({ sourceInquiryId: converted!._id, name: "Converted" });

    const result = await undoLeadImport(batchId, "qa-admin");

    expect(result).toEqual({ ok: true, removed: 1, kept: 2, cleared: 1 });
    expect(await Inquiry.exists({ email: "untouched@beta.io" })).toBeNull();
    expect(await Inquiry.exists({ email: "worked@gamma.co" })).not.toBeNull();
    expect(await Inquiry.exists({ email: "converted@delta.co" })).not.toBeNull();
    const fresh = await Inquiry.findById(existing._id).lean();
    expect(fresh?.website).toBeUndefined();
    expect(fresh?.company).toBe("Acme");
    // The import's note and edit entry on the existing lead are gone; the worked-on lead keeps its history.
    expect(await LeadActivity.countDocuments({ leadId: existing._id })).toBe(0);
    expect(await LeadActivity.countDocuments({ leadId: worked!._id })).toBe(1);

    const [batch] = await listImportBatches();
    expect(batch).toMatchObject({ undoneBy: "qa-admin", undoRemovedCount: 1, undoKeptCount: 2 });
    expect(await undoLeadImport(batchId, "qa-admin")).toEqual({ ok: false, reason: "already-undone" });
  });

  it("keeps a filled field someone has changed since", async () => {
    const existing = await existingLead();
    const { batchId } = await commitLeadImport(
      request([{ email: "old@acme.com", company: "Imported Co" }], { onEmailDuplicate: "fill-empty" }),
      "qa-admin",
    );
    await Inquiry.updateOne({ _id: existing._id }, { $set: { company: "Corrected Co" } });

    await undoLeadImport(batchId, "qa-admin");
    expect((await Inquiry.findById(existing._id).lean())?.company).toBe("Corrected Co");
  });

  it("refuses an unknown batch", async () => {
    expect(await undoLeadImport("nope", "qa-admin")).toEqual({ ok: false, reason: "not-found" });
    expect(await undoLeadImport(new mongoose.Types.ObjectId().toString(), "qa-admin")).toEqual({
      ok: false,
      reason: "not-found",
    });
  });
});
