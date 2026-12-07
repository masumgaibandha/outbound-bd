// Must be the first import — sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts / the models / the repository are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { listLeadActivity } from "@/lib/agency-admin/lead-activity-repository";
import {
  buildLeadsFilterQuery,
  createManualLead,
  listBoardLeads,
  listDueFollowUps,
  listLeadsPage,
  setLeadFollowUp,
  updateLeadDetails,
} from "@/lib/agency-admin/leads-repository";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";

// 2026-12-07 12:00 in Dhaka.
const NOW = new Date("2026-12-07T06:00:00Z");
const day = (dateOnly: string) => new Date(`${dateOnly}T00:00:00+06:00`);

beforeAll(async () => {
  await connectToDatabase();
});

afterEach(async () => {
  await Promise.all([Inquiry.deleteMany({}), LeadActivity.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

async function createLead(overrides: Record<string, unknown> = {}) {
  return Inquiry.create({
    source: "manual",
    channel: "cold-email",
    name: "Sam Prospect",
    email: `${Math.random().toString(36).slice(2)}@acme.com`,
    status: "CONTACTED",
    ...overrides,
  });
}

describe("follow-up filters and the dashboard list", () => {
  it("splits overdue, due today, this week and none by Asia/Dhaka day, never counting closed leads", async () => {
    await createLead({ name: "Overdue", nextFollowUpAt: day("2026-12-05") });
    await createLead({ name: "Today", nextFollowUpAt: day("2026-12-07") });
    await createLead({ name: "In five days", nextFollowUpAt: day("2026-12-12") });
    await createLead({ name: "Later", nextFollowUpAt: day("2026-12-20") });
    await createLead({ name: "None" });
    await createLead({ name: "Won overdue", status: "WON", nextFollowUpAt: day("2026-12-01") });

    const names = async (followUp: "overdue" | "today" | "week" | "none") =>
      (await Inquiry.find(buildLeadsFilterQuery({ followUp }, NOW)).sort({ nextFollowUpAt: 1 }).lean()).map(
        (lead) => lead.name,
      );

    expect(await names("overdue")).toEqual(["Overdue"]);
    expect(await names("today")).toEqual(["Overdue", "Today"]);
    expect(await names("week")).toEqual(["Overdue", "Today", "In five days"]);
    expect(await names("none")).toEqual(["None"]);

    const due = await listDueFollowUps(10, NOW);
    expect(due.leads.map((lead) => lead.name)).toEqual(["Overdue", "Today"]);
    expect(due.totalCount).toBe(2);
  });

  it("sorts by next follow-up with undated leads last", async () => {
    await createLead({ name: "No date" });
    await createLead({ name: "Second", nextFollowUpAt: day("2026-12-10") });
    await createLead({ name: "First", nextFollowUpAt: day("2026-12-08") });

    const { leads } = await listLeadsPage({ sort: "follow-up" }, 1, 10);
    expect(leads.map((lead) => lead.name)).toEqual(["First", "Second", "No date"]);
  });
});

describe("listBoardLeads", () => {
  it("shows open leads and closed ones touched in the last 30 days", async () => {
    await createLead({ name: "Open" });
    await createLead({ name: "Recently won", status: "WON" });
    const old = await createLead({ name: "Old loss", status: "LOST" });
    await Inquiry.collection.updateOne({ _id: old._id }, { $set: { updatedAt: new Date("2026-01-01T00:00:00Z") } });

    const names = (await listBoardLeads({})).map((lead) => lead.name).sort();
    expect(names).toEqual(["Open", "Recently won"]);
  });

  it("narrows by channel and search", async () => {
    await createLead({ name: "LinkedIn person", channel: "linkedin", company: "Beta" });
    await createLead({ name: "Cold person", company: "Gamma" });

    expect((await listBoardLeads({ channel: "linkedin" })).map((lead) => lead.name)).toEqual(["LinkedIn person"]);
    expect((await listBoardLeads({ q: "gamma" })).map((lead) => lead.name)).toEqual(["Cold person"]);
  });
});

describe("createManualLead", () => {
  it("creates a manual lead with its domain, follow-up, stage and first note", async () => {
    const result = await createManualLead(
      {
        name: "Kim",
        email: "kim@beta.io",
        company: "Beta",
        website: undefined,
        channel: "linkedin",
        status: "REPLIED",
        nextFollowUp: "2026-12-09",
        note: "Met at a conference.",
      },
      "qa-admin",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const lead = await Inquiry.findById(result.id).lean();
    expect(lead).toMatchObject({ source: "manual", channel: "linkedin", domain: "beta.io", status: "REPLIED" });
    expect(lead?.nextFollowUpAt?.toISOString()).toBe("2026-12-08T18:00:00.000Z");
    expect(lead?.privacyConsent).toBeUndefined();

    const history = await listLeadActivity(result.id);
    expect(history.map((entry) => entry.type).sort()).toEqual(["note", "status"]);
  });

  it("refuses an email that is already a lead and returns that lead's id", async () => {
    const existing = await createLead({ email: "dup@acme.com", status: "LOST" });
    const result = await createManualLead(
      { name: "Again", email: "dup@acme.com", channel: "other", status: "NEW", company: undefined, website: undefined, nextFollowUp: undefined, note: undefined },
      "qa-admin",
    );
    expect(result).toEqual({ ok: false, duplicateId: String(existing._id) });
    expect(await Inquiry.countDocuments({})).toBe(1);
  });
});

describe("updateLeadDetails", () => {
  it("records only the fields that changed and recomputes the domain", async () => {
    const lead = await createLead({ email: "sam@acme.com", domain: "acme.com", company: "Acme" });
    const result = await updateLeadDetails(
      String(lead._id),
      { name: "Sam Prospect", email: "sam@acme.com", company: undefined, website: "https://www.newco.io", channel: "cold-email" },
      "qa-admin",
    );
    expect(result).toEqual({ ok: true, changedFields: ["company", "website"] });

    const fresh = await Inquiry.findById(lead._id).lean();
    expect(fresh?.company).toBeUndefined();
    expect(fresh?.domain).toBe("newco.io");
    expect((await listLeadActivity(String(lead._id)))[0]).toMatchObject({ type: "updated", changedFields: ["company", "website"] });
  });

  it("refuses an email another lead already has", async () => {
    const other = await createLead({ email: "taken@acme.com" });
    const lead = await createLead({ email: "mine@acme.com" });
    const result = await updateLeadDetails(
      String(lead._id),
      { name: "Sam", email: "taken@acme.com", company: undefined, website: undefined, channel: "cold-email" },
      "qa-admin",
    );
    expect(result).toEqual({ ok: false, reason: "duplicate", duplicateId: String(other._id) });
  });
});

describe("setLeadFollowUp", () => {
  it("sets and clears the date, recording each change once", async () => {
    const lead = await createLead();
    const id = String(lead._id);

    expect(await setLeadFollowUp(id, "2026-12-10", "qa-admin")).toBe(true);
    expect(await setLeadFollowUp(id, "2026-12-10", "qa-admin")).toBe(true);
    expect((await Inquiry.findById(id).lean())?.nextFollowUpAt?.toISOString()).toBe("2026-12-09T18:00:00.000Z");

    expect(await setLeadFollowUp(id, null, "qa-admin")).toBe(true);
    expect((await Inquiry.findById(id).lean())?.nextFollowUpAt).toBeUndefined();

    const history = await listLeadActivity(id);
    expect(history.map((entry) => entry.followUpAt?.toISOString() ?? "cleared")).toEqual([
      "cleared",
      "2026-12-09T18:00:00.000Z",
    ]);
  });

  it("returns false for a missing lead", async () => {
    expect(await setLeadFollowUp(new mongoose.Types.ObjectId().toString(), "2026-12-10", "qa-admin")).toBe(false);
  });
});
