// Must be the first import — sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts is imported. No transaction is used, so the
// standalone helper is enough, same as the 0002 migration test.
import { mongod } from "../helpers/mongodb-memory-server";

import { ObjectId } from "mongodb";
import mongoose from "mongoose";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { connectToDatabase } from "@/lib/mongoose";
import { runCrmLeadsMigration } from "../../scripts/migrations/0003-crm-leads";

const NO_OP_LOG = { info: () => {}, warn: () => {} };

async function getDb() {
  const connection = await connectToDatabase();
  const db = connection.connection.db;
  if (!db) throw new Error("no db");
  return db;
}

function rawLead(overrides: Record<string, unknown> = {}) {
  const now = new Date("2026-10-01T00:00:00Z");
  return {
    _id: new ObjectId(),
    source: "contact",
    name: "Test Visitor",
    email: "visitor@acme.com",
    website: "https://www.acme.com/about",
    budgetRange: "under-2k",
    privacyConsent: true,
    status: "NEW",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

beforeEach(async () => {
  const db = await getDb();
  for (const name of ["inquiries", "leadactivities"]) {
    if ((await db.listCollections({ name }).toArray()).length > 0) await db.dropCollection(name);
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("0003-crm-leads", () => {
  it("dry run reports what it would do and writes nothing", async () => {
    const db = await getDb();
    const lead = rawLead({
      statusHistory: [{ status: "CONTACTED", changedAt: new Date("2026-10-02T00:00:00Z") }],
      notes: [{ text: "Called", createdAt: new Date("2026-10-03T00:00:00Z") }],
    });
    await db.collection("inquiries").insertOne(lead);
    const before = await db.collection("inquiries").findOne({ _id: lead._id });

    const summary = await runCrmLeadsMigration(db, { apply: false }, NO_OP_LOG);

    expect(summary).toEqual({ apply: false, channelMissing: 1, domainMissing: 1, activitiesToCopy: 2 });
    expect(await db.collection("inquiries").findOne({ _id: lead._id })).toEqual(before);
    expect((await db.listCollections({ name: "leadactivities" }).toArray()).length).toBe(0);
  });

  it("sets channel and domain, and copies history and notes with the stage each change came from", async () => {
    const db = await getDb();
    const withHistory = rawLead({
      statusHistory: [
        { status: "CONTACTED", changedAt: new Date("2026-10-02T00:00:00Z") },
        { status: "CALL_BOOKED", changedAt: new Date("2026-10-04T00:00:00Z") },
      ],
      notes: [{ text: "Called", createdAt: new Date("2026-10-03T00:00:00Z") }],
    });
    const freeMailbox = rawLead({ email: "sam@gmail.com", website: "" });
    const fromEmail = rawLead({ email: "kim@beta.io", website: undefined });
    await db.collection("inquiries").insertMany([withHistory, freeMailbox, fromEmail]);

    const summary = await runCrmLeadsMigration(db, { apply: true }, NO_OP_LOG);
    expect(summary).toMatchObject({ channelSet: 3, domainSet: 2, activitiesCopied: 3 });

    const leads = await db.collection("inquiries").find({}).toArray();
    expect(leads.every((doc) => doc.channel === "website-form")).toBe(true);
    const byId = new Map(leads.map((doc) => [String(doc._id), doc]));
    expect(byId.get(String(withHistory._id))?.domain).toBe("acme.com");
    expect(byId.get(String(freeMailbox._id))?.domain).toBeUndefined();
    expect(byId.get(String(fromEmail._id))?.domain).toBe("beta.io");
    // The legacy arrays are left in place.
    expect(byId.get(String(withHistory._id))?.statusHistory).toHaveLength(2);

    const activities = await db.collection("leadactivities").find({}).sort({ createdAt: 1 }).toArray();
    expect(
      activities.map((doc) => [doc.type, doc.fromStatus, doc.toStatus, doc.text, doc.actor, String(doc.leadId)]),
    ).toEqual([
      ["status", "NEW", "CONTACTED", undefined, "migration", String(withHistory._id)],
      ["note", undefined, undefined, "Called", "migration", String(withHistory._id)],
      ["status", "CONTACTED", "CALL_BOOKED", undefined, "migration", String(withHistory._id)],
    ]);
  });

  it("is idempotent, and a re-run copies only history added since the last run", async () => {
    const db = await getDb();
    const lead = rawLead({ notes: [{ text: "One", createdAt: new Date("2026-10-02T00:00:00Z") }] });
    await db.collection("inquiries").insertOne(lead);

    await runCrmLeadsMigration(db, { apply: true }, NO_OP_LOG);
    const second = await runCrmLeadsMigration(db, { apply: true }, NO_OP_LOG);
    expect(second).toMatchObject({ channelMissing: 0, domainMissing: 0, activitiesToCopy: 0, activitiesCopied: 0 });

    // Old production code keeps appending to the arrays until the CRM deploy.
    await db
      .collection("inquiries")
      .updateOne({ _id: lead._id }, { $push: { notes: { text: "Two", createdAt: new Date("2026-10-05T00:00:00Z") } } } as never);
    await db.collection("inquiries").insertOne(rawLead({ email: "new@gamma.dev", website: "gamma.dev" }));

    const third = await runCrmLeadsMigration(db, { apply: true }, NO_OP_LOG);
    expect(third).toMatchObject({ channelSet: 1, domainSet: 1, activitiesCopied: 1 });
    expect(await db.collection("leadactivities").countDocuments({})).toBe(2);
  });
});
