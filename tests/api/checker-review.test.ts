// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const sendContactNotification = vi.hoisted(() => vi.fn(async () => ({ ok: true as const })));
vi.mock("@/lib/contact-notification", () => ({ sendContactNotification }));

import { POST } from "@/app/api/tools/checker-review/route";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";

function request(body: unknown, ip = "198.51.100.21") {
  return new Request("http://localhost:3000/api/tools/checker-review", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

function payload(overrides: Record<string, unknown> = {}) {
  return {
    email: "Sam@Acme.com",
    domain: "https://www.Acme.com/about",
    honeypot: "",
    startedAt: Date.now() - 5000,
    ...overrides,
  };
}

beforeAll(async () => {
  await connectToDatabase();
});

beforeEach(async () => {
  sendContactNotification.mockClear();
  await Promise.all([Inquiry.deleteMany({}), LeadActivity.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("POST /api/tools/checker-review", () => {
  it("saves a checker-popup lead with the normalized domain and sends the admin notification", async () => {
    const response = await POST(request(payload()));
    expect(response.status).toBe(201);

    const lead = await Inquiry.findOne({ email: "sam@acme.com" }).lean<Record<string, unknown>>();
    expect(lead).toMatchObject({
      source: "checker-popup",
      channel: "website-form",
      // No name field in the popup: the email stands in for it.
      name: "sam@acme.com",
      website: "acme.com",
      domain: "acme.com",
      status: "NEW",
    });

    expect(sendContactNotification).toHaveBeenCalledTimes(1);
    expect(sendContactNotification).toHaveBeenCalledWith(
      expect.objectContaining({ source: "checker-popup", email: "sam@acme.com", website: "acme.com", inquiryId: String(lead?._id) }),
    );
  });

  it("merges into an open lead with the same email, filling only an empty website", async () => {
    const existing = await Inquiry.create({
      name: "Sam Lee",
      email: "sam@acme.com",
      source: "contact",
      channel: "website-form",
      status: "CONTACTED",
    });

    const response = await POST(request(payload()));
    expect(response.status).toBe(201);

    expect(await Inquiry.countDocuments()).toBe(1);
    const lead = await Inquiry.findById(existing._id).lean<Record<string, unknown>>();
    expect(lead).toMatchObject({ name: "Sam Lee", source: "contact", website: "acme.com", status: "CONTACTED" });
    const activity = await LeadActivity.findOne({ leadId: existing._id }).lean<Record<string, unknown>>();
    expect(activity).toMatchObject({ type: "form-resubmitted", details: { source: "checker-popup" } });
  });

  it("rejects a bad email or domain with field errors and saves nothing", async () => {
    const response = await POST(request(payload({ email: "nope", domain: "localhost" })));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(Object.keys(json.fieldErrors).sort()).toEqual(["domain", "email"]);
    expect(await Inquiry.countDocuments()).toBe(0);
    expect(sendContactNotification).not.toHaveBeenCalled();
  });

  it("silently drops a honeypot submission", async () => {
    const response = await POST(request(payload({ honeypot: "filled" })));
    expect(response.status).toBe(201);
    expect(await Inquiry.countDocuments()).toBe(0);
    expect(sendContactNotification).not.toHaveBeenCalled();
  });
});

describe("POST /api/tools/checker-review — submission id", () => {
  it("passes the new lead's id for a created lead and the timeline entry's id for a merge, never the lead id twice", async () => {
    await POST(request(payload(), "198.51.100.40"));
    await POST(request(payload({ domain: "acme.io" }), "198.51.100.41"));
    const lead = await Inquiry.findOne({ email: "sam@acme.com" });
    const merge = await LeadActivity.findOne({ leadId: lead?._id, type: "form-resubmitted" });
    const ids = sendContactNotification.mock.calls.map((call) => (call as unknown as [{ submissionId: string }])[0].submissionId);
    expect(ids).toEqual([String(lead?._id), String(merge?._id)]);
  });
});
