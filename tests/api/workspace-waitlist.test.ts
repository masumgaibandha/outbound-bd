// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { POST } from "@/app/api/workspace-waitlist/route";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";

function request(body: unknown, ip = "198.51.100.7") {
  return new Request("http://localhost:3000/api/workspace-waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

function payload(overrides: Record<string, unknown> = {}) {
  return {
    name: "Rina Owner",
    email: "Rina@Brightco.com",
    company: "Brightco",
    honeypot: "",
    startedAt: Date.now() - 5000,
    ...overrides,
  };
}

beforeAll(async () => {
  await connectToDatabase();
});

beforeEach(async () => {
  await Promise.all([Inquiry.deleteMany({}), LeadActivity.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("POST /api/workspace-waitlist", () => {
  it("creates a tagged lead with a waitlist activity", async () => {
    const response = await POST(request(payload()));
    expect(response.status).toBe(201);

    const lead = await Inquiry.findOne({ email: "rina@brightco.com" }).lean<Record<string, unknown>>();
    expect(lead).toMatchObject({
      source: "workspace-waitlist",
      channel: "website-form",
      company: "Brightco",
      domain: "brightco.com",
      tags: ["workspace-waitlist"],
      status: "NEW",
    });
    const activities = await LeadActivity.find({ leadId: lead?._id }).lean();
    expect(activities).toHaveLength(1);
    expect(activities[0]).toMatchObject({ type: "waitlist-joined", actor: "website", details: { Name: "Rina Owner", Company: "Brightco" } });
  });

  it("tags an open lead with the same email instead of creating a second one", async () => {
    const existing = await Inquiry.create({
      source: "manual",
      channel: "linkedin",
      name: "Rina",
      email: "rina@brightco.com",
      status: "CONTACTED",
    });
    expect((await POST(request(payload()))).status).toBe(201);

    expect(await Inquiry.countDocuments()).toBe(1);
    const lead = await Inquiry.findById(existing._id).lean<Record<string, unknown>>();
    expect(lead).toMatchObject({ tags: ["workspace-waitlist"], company: "Brightco", status: "CONTACTED", channel: "linkedin" });
    const activity = await LeadActivity.findOne({ leadId: existing._id }).lean();
    expect(activity).toMatchObject({ type: "waitlist-joined", changedFields: ["company"], ipAddress: "198.51.100.7" });

    // A double submit within 5 minutes writes nothing more.
    expect((await POST(request(payload()))).status).toBe(201);
    expect(await LeadActivity.countDocuments({ leadId: existing._id })).toBe(1);
  });

  it("rejects missing fields with field errors and saves nothing", async () => {
    const response = await POST(request(payload({ company: "", email: "nope" })));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(Object.keys(json.fieldErrors).sort()).toEqual(["company", "email"]);
    expect(await Inquiry.countDocuments()).toBe(0);
  });

  it("silently drops a honeypot submission", async () => {
    expect((await POST(request(payload({ honeypot: "bot" })))).status).toBe(201);
    expect(await Inquiry.countDocuments()).toBe(0);
  });

  it("shares the forms' per-IP limit", async () => {
    for (let i = 0; i < 3; i += 1) {
      expect((await POST(request(payload({ email: `person${i}@brightco.com` })))).status).toBe(201);
    }
    expect((await POST(request(payload({ email: "person9@brightco.com" })))).status).toBe(429);
  });
});
