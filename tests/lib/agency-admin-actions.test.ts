// Must be the first import — sets MONGODB_URI (and NEXT_PUBLIC_APP_URL) to
// an isolated in-memory instance before env.ts / mongoose.ts / admin-auth.ts
// / actions.ts are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));

// `revalidatePath` requires a live Next.js request-handling store that
// doesn't exist when a Server Action is invoked directly from a test.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { connectToDatabase } from "@/lib/mongoose";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { LeadImportBatch } from "@/lib/models/lead-import-batch";
import { commitImportAction, previewImportAction, undoImportAction } from "@/app/admin/(panel)/leads/import/actions";
import { RATE_LIMIT_COLLECTION } from "@/lib/masterclass/rate-limit";
import {
  addNoteAction,
  changeStatusAction,
  createLeadAction,
  moveLeadAction,
  setFollowUpAction,
  updateLeadDetailsAction,
} from "@/app/admin/(panel)/leads/actions";
import { NOT_AUTHORIZED_MESSAGE, ORIGIN_REJECTED_MESSAGE } from "@/lib/agency-admin/messages";

const ADMIN_USER = "qa-agency-admin";
const ADMIN_PASSWORD = "qa-correct-horse-battery-staple";
// The forwarded host/proto stand in for whatever Vercel sets per deployment
// (Production, or any ephemeral Preview URL) — the action derives its
// expected origin from these, never from a fixed configured URL. See
// src/lib/agency-admin/origin.ts.
const FORWARDED_HOST = "outbound-preview-abc123.vercel.app";
const MATCHING_ORIGIN = `https://${FORWARDED_HOST}`;

function basicAuthHeader(user: string, password: string): string {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
}

function mockRequestHeaders(
  opts: {
    authorization?: string | null;
    origin?: string | null;
    secFetchSite?: string | null;
    forwardedHost?: string | null;
    forwardedProto?: string | null;
    ip?: string;
  } = {},
) {
  const {
    authorization = basicAuthHeader(ADMIN_USER, ADMIN_PASSWORD),
    origin = MATCHING_ORIGIN,
    secFetchSite = "same-origin",
    forwardedHost = FORWARDED_HOST,
    forwardedProto = "https",
    ip = "203.0.113.9",
  } = opts;
  const map = new Map<string, string>();
  if (authorization !== null) map.set("authorization", authorization);
  if (origin !== null) map.set("origin", origin);
  if (secFetchSite !== null) map.set("sec-fetch-site", secFetchSite);
  if (forwardedHost !== null) map.set("x-forwarded-host", forwardedHost);
  if (forwardedProto !== null) map.set("x-forwarded-proto", forwardedProto);
  map.set("x-forwarded-for", ip);
  headersMock.mockResolvedValue({ get: (key: string) => map.get(key.toLowerCase()) ?? null });
}

async function createLead(overrides: Partial<Record<string, unknown>> = {}) {
  return Inquiry.create({
    source: "contact",
    name: "Test Lead",
    email: "lead@example.com",
    website: "https://acme.example.com",
    budgetRange: "2k-plus",
    privacyConsent: true,
    status: "NEW",
    ...overrides,
  });
}

beforeAll(async () => {
  await connectToDatabase();
});

beforeEach(async () => {
  const connection = await connectToDatabase();
  await Promise.all([
    Inquiry.deleteMany({}),
    LeadActivity.deleteMany({}),
    LeadImportBatch.deleteMany({}),
    connection.connection.db?.collection(RATE_LIMIT_COLLECTION).deleteMany({}),
  ]);

  vi.unstubAllEnvs();
  vi.stubEnv("AGENCY_ADMIN_USER", ADMIN_USER);
  vi.stubEnv("AGENCY_ADMIN_PASSWORD", ADMIN_PASSWORD);
  vi.stubEnv("AGENCY_ADMIN_RATE_LIMIT_SECRET", "qa-agency-rate-limit-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
  headersMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("changeStatusAction", () => {
  it("updates status and records a status activity by the signed-in admin for an authorized request", async () => {
    const lead = await createLead();
    mockRequestHeaders();

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result.ok).toBe(true);
    const fresh = await Inquiry.findById(lead._id);
    expect(fresh?.status).toBe("CONTACTED");
    const activity = await LeadActivity.find({ leadId: lead._id }).lean();
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({ type: "status", fromStatus: "NEW", toStatus: "CONTACTED", actor: ADMIN_USER });
  });

  it("rejects an unauthorized request and never mutates the document", async () => {
    const lead = await createLead();
    mockRequestHeaders({ authorization: null });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result.ok).toBe(false);
    const fresh = await Inquiry.findById(lead._id);
    expect(fresh?.status).toBe("NEW");
  });

  it("succeeds when Origin matches the forwarded host (Preview or Production alike)", async () => {
    const lead = await createLead();
    mockRequestHeaders({ forwardedHost: "outboundbd.com", origin: "https://outboundbd.com" });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result.ok).toBe(true);
  });

  it("rejects a cross-origin request even with correct credentials, with a distinct message from an auth failure", async () => {
    const lead = await createLead();
    mockRequestHeaders({ origin: "https://evil.example.com" });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(result.message).not.toBe(NOT_AUTHORIZED_MESSAGE);
    const fresh = await Inquiry.findById(lead._id);
    expect(fresh?.status).toBe("NEW");
  });

  it("rejects when the Origin header is missing entirely, even with correct credentials and a matching forwarded host", async () => {
    const lead = await createLead();
    mockRequestHeaders({ origin: null });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    const fresh = await Inquiry.findById(lead._id);
    expect(fresh?.status).toBe("NEW");
  });

  it("rejects on auth failure with the auth message, even when the origin would otherwise match", async () => {
    const lead = await createLead();
    mockRequestHeaders({ authorization: null });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
  });

  it("rejects on auth failure even when the origin is ALSO mismatched — the auth message wins, never the origin one", async () => {
    const lead = await createLead();
    mockRequestHeaders({ authorization: null, origin: "https://evil.example.com" });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
    const fresh = await Inquiry.findById(lead._id);
    expect(fresh?.status).toBe("NEW");
  });

  it("rejects an invalid status value", async () => {
    const lead = await createLead();
    mockRequestHeaders();

    const formData = new FormData();
    formData.set("status", "NOT_A_REAL_STATUS");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result.ok).toBe(false);
    const fresh = await Inquiry.findById(lead._id);
    expect(fresh?.status).toBe("NEW");
  });

  it("returns not-found for a nonexistent lead id", async () => {
    mockRequestHeaders();
    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(new mongoose.Types.ObjectId().toString(), { ok: true, message: "" }, formData);
    expect(result.ok).toBe(false);
  });
});

describe("addNoteAction", () => {
  it("appends a note for an authorized request", async () => {
    const lead = await createLead();
    mockRequestHeaders();

    const formData = new FormData();
    formData.set("text", "Called, left voicemail.");
    const result = await addNoteAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result.ok).toBe(true);
    const notes = await LeadActivity.find({ leadId: lead._id, type: "note" }).lean();
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ text: "Called, left voicemail.", actor: ADMIN_USER });
  });

  it("rejects an empty note", async () => {
    const lead = await createLead();
    mockRequestHeaders();

    const formData = new FormData();
    formData.set("text", "   ");
    const result = await addNoteAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result.ok).toBe(false);
    expect(await LeadActivity.countDocuments({ leadId: lead._id })).toBe(0);
  });

  it("rejects an unauthorized request and never mutates the document", async () => {
    const lead = await createLead();
    mockRequestHeaders({ authorization: null });

    const formData = new FormData();
    formData.set("text", "Should not be saved.");
    const result = await addNoteAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
    expect(await LeadActivity.countDocuments({ leadId: lead._id })).toBe(0);
  });

  it("succeeds when Origin matches the forwarded host", async () => {
    const lead = await createLead();
    mockRequestHeaders({ forwardedHost: "outboundbd.com", origin: "https://outboundbd.com" });

    const formData = new FormData();
    formData.set("text", "Left voicemail.");
    const result = await addNoteAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result.ok).toBe(true);
  });

  it("rejects a mismatched origin with a distinct message from an auth failure, and never mutates the document", async () => {
    const lead = await createLead();
    mockRequestHeaders({ origin: "https://evil.example.com" });

    const formData = new FormData();
    formData.set("text", "Should not be saved.");
    const result = await addNoteAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await LeadActivity.countDocuments({ leadId: lead._id })).toBe(0);
  });

  it("rejects when the Origin header is missing entirely, even with correct credentials", async () => {
    const lead = await createLead();
    mockRequestHeaders({ origin: null });

    const formData = new FormData();
    formData.set("text", "Should not be saved.");
    const result = await addNoteAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await LeadActivity.countDocuments({ leadId: lead._id })).toBe(0);
  });
});

describe("CRM actions (move, follow-up, edit, create)", () => {
  it("moveLeadAction moves a lead and records who moved it", async () => {
    const lead = await createLead();
    mockRequestHeaders();

    const result = await moveLeadAction(String(lead._id), "REPLIED");

    expect(result.ok).toBe(true);
    expect((await Inquiry.findById(lead._id))?.status).toBe("REPLIED");
    expect(await LeadActivity.findOne({ leadId: lead._id }).lean()).toMatchObject({ toStatus: "REPLIED", actor: ADMIN_USER });
  });

  it("every CRM action refuses an unauthorized or cross-origin request without writing anything", async () => {
    const lead = await createLead();
    const id = String(lead._id);
    const followUp = new FormData();
    followUp.set("followUp", "2026-12-10");
    const details = new FormData();
    details.set("name", "Changed");
    details.set("email", "changed@example.com");
    details.set("channel", "linkedin");
    const newLead = new FormData();
    newLead.set("name", "New");
    newLead.set("email", "new@example.com");
    newLead.set("channel", "linkedin");

    for (const headers of [{ authorization: null }, { origin: "https://evil.example.com" }]) {
      mockRequestHeaders(headers);
      expect((await moveLeadAction(id, "WON")).ok).toBe(false);
      expect((await setFollowUpAction(id, { ok: true, message: "" }, followUp)).ok).toBe(false);
      expect((await updateLeadDetailsAction(id, { ok: true, message: "" }, details)).ok).toBe(false);
      expect((await createLeadAction({ ok: true, message: "" }, newLead)).ok).toBe(false);
    }

    const fresh = await Inquiry.findById(lead._id).lean();
    expect(fresh).toMatchObject({ status: "NEW", name: "Test Lead" });
    expect(fresh?.nextFollowUpAt).toBeUndefined();
    expect(await Inquiry.countDocuments({})).toBe(1);
    expect(await LeadActivity.countDocuments({})).toBe(0);
  });

  it("moveLeadAction rejects an unknown stage", async () => {
    const lead = await createLead();
    mockRequestHeaders();
    expect((await moveLeadAction(String(lead._id), "ARCHIVED")).ok).toBe(false);
  });

  it("setFollowUpAction saves a date and clears it with the clear intent", async () => {
    const lead = await createLead();
    mockRequestHeaders();

    const save = new FormData();
    save.set("followUp", "2026-12-10");
    expect((await setFollowUpAction(String(lead._id), { ok: true, message: "" }, save)).message).toBe("Follow-up saved.");

    const clear = new FormData();
    clear.set("followUp", "2026-12-10");
    clear.set("intent", "clear");
    expect((await setFollowUpAction(String(lead._id), { ok: true, message: "" }, clear)).message).toBe("Follow-up cleared.");
    expect((await Inquiry.findById(lead._id).lean())?.nextFollowUpAt).toBeUndefined();
  });

  it("createLeadAction returns field errors and the submitted values for an invalid form", async () => {
    mockRequestHeaders();
    const form = new FormData();
    form.set("name", "");
    form.set("email", "not-an-email");
    form.set("channel", "website-form");
    form.set("note", "keep me");

    const result = await createLeadAction({ ok: true, message: "" }, form);

    expect(result.ok).toBe(false);
    expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["channel", "email", "name"]);
    expect(result.values?.note).toBe("keep me");
    expect(await Inquiry.countDocuments({})).toBe(0);
  });

  it("createLeadAction creates the lead and redirects to it", async () => {
    mockRequestHeaders();
    const form = new FormData();
    form.set("name", "Kim");
    form.set("email", "kim@beta.io");
    form.set("channel", "linkedin");
    form.set("status", "NEW");

    await expect(createLeadAction({ ok: true, message: "" }, form)).rejects.toThrow("NEXT_REDIRECT");
    expect(await Inquiry.findOne({ email: "kim@beta.io" }).lean()).toMatchObject({ source: "manual", channel: "linkedin" });
  });
});

describe("CSV import actions", () => {
  const importRequest = {
    fileName: "list.csv",
    channel: "linkedin",
    onEmailDuplicate: "skip",
    skipDomainDuplicates: true,
    rows: [{ email: "kim@beta.io", name: "Kim" }],
  };

  it("refuse an unauthorized or cross-origin request without writing anything", async () => {
    for (const headers of [{ authorization: null }, { origin: "https://evil.example.com" }]) {
      mockRequestHeaders(headers);
      expect((await previewImportAction(importRequest)).ok).toBe(false);
      expect((await commitImportAction(importRequest)).ok).toBe(false);
    }
    expect(await Inquiry.countDocuments({})).toBe(0);
    expect(await LeadImportBatch.countDocuments({})).toBe(0);
  });

  it("imports as the signed-in admin, and undo needs auth too", async () => {
    mockRequestHeaders();
    const result = await commitImportAction(importRequest);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(await LeadImportBatch.findById(result.batchId).lean()).toMatchObject({ actor: ADMIN_USER, createdCount: 1 });

    mockRequestHeaders({ authorization: null });
    expect((await undoImportAction(result.batchId)).ok).toBe(false);
    expect(await Inquiry.countDocuments({})).toBe(1);

    mockRequestHeaders();
    expect(await undoImportAction(result.batchId)).toEqual({ ok: true, message: "Undone: removed 1 lead." });
    expect(await Inquiry.countDocuments({})).toBe(0);
  });

  it("rejects a request that doesn't match the schema", async () => {
    mockRequestHeaders();
    expect(await commitImportAction({ ...importRequest, channel: "website-form" })).toMatchObject({ ok: false });
    expect(await commitImportAction({ ...importRequest, rows: [] })).toEqual({
      ok: false,
      message: "The file has no rows to import.",
    });
  });
});
