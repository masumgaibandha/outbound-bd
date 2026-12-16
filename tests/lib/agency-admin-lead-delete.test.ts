// Must be the first import: sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts / the models / actions.ts are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose, { Types } from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` in mockAdminRequestHeaders() decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`redirect:${url}`);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));

import { bulkDeleteLeadsAction, deleteLeadAction } from "@/app/admin/(panel)/leads/actions";
import { deleteLeads, findConvertedLeadIds } from "@/lib/agency-admin/lead-delete";
import { ORIGIN_REJECTED_MESSAGE, SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";
import { Client } from "@/lib/models/client";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { LeadImportBatch } from "@/lib/models/lead-import-batch";
import { connectToDatabase } from "@/lib/mongoose";
import { mockAdminRequestHeaders } from "../helpers/agency-admin-request";

const signedIn = () => mockAdminRequestHeaders(headersMock);

let counter = 0;
async function createLead(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return Inquiry.create({
    source: "manual",
    channel: "cold-email",
    name: `Lead ${counter}`,
    email: `lead${counter}@acme.example`,
    status: "CONTACTED",
    ...overrides,
  });
}

/** A lead with a note, an inbox order and a stage change on its timeline. */
async function createLeadWithHistory(overrides: Record<string, unknown> = {}) {
  const lead = await createLead(overrides);
  await LeadActivity.create([
    { leadId: lead._id, type: "note", actor: "Masum", text: "Called them." },
    { leadId: lead._id, type: "mailbox-order", actor: "website", details: { reference: "MO-ABC123" } },
    { leadId: lead._id, type: "status", actor: "Masum", fromStatus: "NEW", toStatus: "CONTACTED" },
  ]);
  return lead;
}

async function convertToClient(leadId: Types.ObjectId) {
  return Client.create({
    name: "Client",
    company: "Acme",
    email: `client-${String(leadId)}@acme.example`,
    website: "https://acme.example",
    sourceInquiryId: leadId,
    plan: "LAUNCH",
    monthlyAmountCents: 150000,
    billingDayOfMonth: 1,
    startDate: new Date("2026-12-01T00:00:00Z"),
  });
}

beforeAll(async () => {
  await connectToDatabase();
});

beforeEach(async () => {
  await Promise.all([
    Inquiry.deleteMany({}),
    LeadActivity.deleteMany({}),
    LeadImportBatch.deleteMany({}),
    Client.deleteMany({}),
  ]);
});

afterEach(() => {
  headersMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("deleteLeadAction (lead page)", () => {
  it("deletes the lead with its timeline and import entries, then opens the Leads list with a message", async () => {
    const lead = await createLeadWithHistory();
    const other = await createLeadWithHistory();
    await LeadImportBatch.create({
      fileName: "leads.csv",
      channel: "cold-email",
      actor: "Masum",
      counts: {},
      filled: [
        { leadId: lead._id, values: { company: "Acme" } },
        { leadId: other._id, values: { company: "Other" } },
      ],
    });
    signedIn();

    await expect(deleteLeadAction(String(lead._id))).rejects.toMatchObject({ url: "/admin/leads?deleted=1" });

    expect(await Inquiry.findById(lead._id)).toBeNull();
    expect(await LeadActivity.countDocuments({ leadId: lead._id })).toBe(0);
    const batch = await LeadImportBatch.findOne().lean<{ filled: { leadId: Types.ObjectId }[] }>();
    expect(batch?.filled.map((entry) => String(entry.leadId))).toEqual([String(other._id)]);

    // Nothing else is touched.
    expect(await Inquiry.findById(other._id)).not.toBeNull();
    expect(await LeadActivity.countDocuments({ leadId: other._id })).toBe(3);
  });

  it("refuses a lead that was converted to a client and keeps everything", async () => {
    const lead = await createLeadWithHistory({ status: "WON" });
    await convertToClient(lead._id);
    signedIn();

    const result = await deleteLeadAction(String(lead._id));

    expect(result).toEqual({ ok: false, message: "This lead was converted to a client, so it can't be deleted." });
    expect(await Inquiry.findById(lead._id)).not.toBeNull();
    expect(await LeadActivity.countDocuments({ leadId: lead._id })).toBe(3);
    expect(await Client.countDocuments({ sourceInquiryId: lead._id })).toBe(1);
  });

  it("answers not found for a lead that is already gone, and rejects an invalid id", async () => {
    signedIn();
    expect(await deleteLeadAction(new Types.ObjectId().toString())).toEqual({
      ok: false,
      message: "Lead not found. It may already be deleted.",
    });
    expect(await deleteLeadAction("not-an-id")).toEqual({ ok: false, message: "Invalid lead." });
  });

  it("deletes nothing without a valid session", async () => {
    const lead = await createLeadWithHistory();
    mockAdminRequestHeaders(headersMock, { signedIn: false });

    expect(await deleteLeadAction(String(lead._id))).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });
    expect(await Inquiry.findById(lead._id)).not.toBeNull();
    expect(await LeadActivity.countDocuments({ leadId: lead._id })).toBe(3);
  });

  it("deletes nothing when the request comes from another origin", async () => {
    const lead = await createLead();
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example" });

    expect(await deleteLeadAction(String(lead._id))).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await Inquiry.findById(lead._id)).not.toBeNull();
  });
});

describe("bulkDeleteLeadsAction (Leads table)", () => {
  it("deletes every selected lead with its timeline and leaves the rest", async () => {
    const a = await createLeadWithHistory();
    const b = await createLeadWithHistory();
    const keep = await createLeadWithHistory();
    signedIn();

    const result = await bulkDeleteLeadsAction([String(a._id), String(b._id)]);

    expect(result).toEqual({ ok: true, message: "2 leads deleted." });
    expect(await Inquiry.countDocuments({ _id: { $in: [a._id, b._id] } })).toBe(0);
    expect(await LeadActivity.countDocuments({ leadId: { $in: [a._id, b._id] } })).toBe(0);
    expect(await Inquiry.findById(keep._id)).not.toBeNull();
    expect(await LeadActivity.countDocuments({ leadId: keep._id })).toBe(3);
  });

  it("skips converted leads and reports how many were skipped", async () => {
    const plain = await createLeadWithHistory();
    const won = await createLeadWithHistory({ status: "WON" });
    await convertToClient(won._id);
    signedIn();

    const result = await bulkDeleteLeadsAction([String(plain._id), String(won._id)]);

    expect(result).toEqual({ ok: true, message: "1 lead deleted. 1 skipped: converted to a client." });
    expect(await Inquiry.findById(plain._id)).toBeNull();
    expect(await Inquiry.findById(won._id)).not.toBeNull();
    expect(await LeadActivity.countDocuments({ leadId: won._id })).toBe(3);
  });

  it("deletes nothing when every selected lead was converted", async () => {
    const won = await createLead({ status: "WON" });
    await convertToClient(won._id);
    signedIn();

    expect(await bulkDeleteLeadsAction([String(won._id)])).toEqual({
      ok: false,
      message: "No leads deleted. 1 skipped: converted to a client.",
    });
    expect(await Inquiry.findById(won._id)).not.toBeNull();
  });

  it("refuses more than 100 leads at once, like every bulk action", async () => {
    const lead = await createLead();
    signedIn();
    const ids = [String(lead._id), ...Array.from({ length: 100 }, () => new Types.ObjectId().toString())];

    expect(await bulkDeleteLeadsAction(ids)).toEqual({ ok: false, message: "Select at most 100 leads." });
    expect(await Inquiry.findById(lead._id)).not.toBeNull();
  });

  it("deletes nothing without a valid session", async () => {
    const lead = await createLeadWithHistory();
    mockAdminRequestHeaders(headersMock, { signedIn: false });

    expect(await bulkDeleteLeadsAction([String(lead._id)])).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });
    expect(await Inquiry.findById(lead._id)).not.toBeNull();
    expect(await LeadActivity.countDocuments({ leadId: lead._id })).toBe(3);
  });
});

describe("deleteLeads", () => {
  it("reports deleted, converted and missing ids, and counts a repeated id once", async () => {
    const a = await createLead();
    const won = await createLead({ status: "WON" });
    await convertToClient(won._id);
    const gone = new Types.ObjectId().toString();

    const result = await deleteLeads([String(a._id), String(a._id), String(won._id), gone]);

    expect(result).toEqual({ deleted: 1, converted: [String(won._id)], missing: 1 });
    expect(await findConvertedLeadIds([String(a._id), String(won._id)])).toEqual([String(won._id)]);
  });
});
