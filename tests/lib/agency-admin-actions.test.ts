// Must be the first import — sets MONGODB_URI (and NEXT_PUBLIC_APP_URL) to
// an isolated in-memory instance before env.ts / mongoose.ts / admin-auth.ts
// / actions.ts are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` in mockAdminRequestHeaders() decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);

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
  bulkChangeStageAction,
  changeStatusAction,
  createLeadAction,
  moveLeadAction,
  setFollowUpAction,
  updateLeadDetailsAction,
} from "@/app/admin/(panel)/leads/actions";
import { ORIGIN_REJECTED_MESSAGE, SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";
import { ADMIN_ACTOR, adminSession } from "../helpers/agency-admin-request";

// The forwarded host/proto stand in for whatever Vercel sets per deployment
// (Production, or any ephemeral Preview URL) — the action derives its
// expected origin from these, never from a fixed configured URL. See
// src/lib/agency-admin/origin.ts.
const FORWARDED_HOST = "outbound-preview-abc123.vercel.app";
const MATCHING_ORIGIN = `https://${FORWARDED_HOST}`;

function mockRequestHeaders(
  opts: {
    signedIn?: boolean;
    origin?: string | null;
    secFetchSite?: string | null;
    forwardedHost?: string | null;
    forwardedProto?: string | null;
    ip?: string;
  } = {},
) {
  const {
    signedIn = true,
    origin = MATCHING_ORIGIN,
    secFetchSite = "same-origin",
    forwardedHost = FORWARDED_HOST,
    forwardedProto = "https",
    ip = "203.0.113.9",
  } = opts;
  const map = new Map<string, string>();
  adminSession.signedIn = signedIn;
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
    expect(activity[0]).toMatchObject({ type: "status", fromStatus: "NEW", toStatus: "CONTACTED", actor: ADMIN_ACTOR });
  });

  it("rejects an unauthorized request and never mutates the document", async () => {
    const lead = await createLead();
    mockRequestHeaders({ signedIn: false });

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

  it("rejects a cross-origin request even when signed in, with a distinct message from an auth failure", async () => {
    const lead = await createLead();
    mockRequestHeaders({ origin: "https://evil.example.com" });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(result.message).not.toBe(SESSION_EXPIRED_MESSAGE);
    const fresh = await Inquiry.findById(lead._id);
    expect(fresh?.status).toBe("NEW");
  });

  it("rejects when the Origin header is missing entirely, even when signed in and a matching forwarded host", async () => {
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
    mockRequestHeaders({ signedIn: false });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });
  });

  it("rejects on auth failure even when the origin is ALSO mismatched — the auth message wins, never the origin one", async () => {
    const lead = await createLead();
    mockRequestHeaders({ signedIn: false, origin: "https://evil.example.com" });

    const formData = new FormData();
    formData.set("status", "CONTACTED");
    const result = await changeStatusAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });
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
    expect(notes[0]).toMatchObject({ text: "Called, left voicemail.", actor: ADMIN_ACTOR });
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
    mockRequestHeaders({ signedIn: false });

    const formData = new FormData();
    formData.set("text", "Should not be saved.");
    const result = await addNoteAction(String(lead._id), { ok: true, message: "" }, formData);

    expect(result).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });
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

  it("rejects when the Origin header is missing entirely, even when signed in", async () => {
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
    expect(await LeadActivity.findOne({ leadId: lead._id }).lean()).toMatchObject({ toStatus: "REPLIED", actor: ADMIN_ACTOR });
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

    for (const headers of [{ signedIn: false }, { origin: "https://evil.example.com" }]) {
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

describe("bulkChangeStageAction", () => {
  it("moves every selected lead and records one status entry per lead that changed", async () => {
    const a = await createLead({ email: "a@example.com" });
    const b = await createLead({ email: "b@example.com" });
    const c = await createLead({ email: "c@example.com", status: "WON" });
    const untouched = await createLead({ email: "d@example.com" });
    mockRequestHeaders();

    const result = await bulkChangeStageAction([String(a._id), String(b._id), String(c._id), String(a._id)], "WON");

    expect(result).toEqual({ ok: true, message: "3 leads moved to Won." });
    expect((await Inquiry.find({ status: "WON" }).lean()).map((lead) => lead.email).sort()).toEqual([
      "a@example.com",
      "b@example.com",
      "c@example.com",
    ]);
    expect((await Inquiry.findById(untouched._id))?.status).toBe("NEW");
    // c was already Won: no entry for it.
    expect(await LeadActivity.countDocuments({ type: "status", toStatus: "WON", actor: ADMIN_ACTOR })).toBe(2);
  });

  it("refuses an unauthorized or cross-origin request, and a bad selection or stage, without writing anything", async () => {
    const lead = await createLead();
    const id = String(lead._id);

    for (const headers of [{ signedIn: false }, { origin: "https://evil.example.com" }]) {
      mockRequestHeaders(headers);
      expect((await bulkChangeStageAction([id], "WON")).ok).toBe(false);
    }
    mockRequestHeaders({ signedIn: false });
    expect(await bulkChangeStageAction([id], "WON")).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });

    mockRequestHeaders();
    expect((await bulkChangeStageAction([], "WON")).ok).toBe(false);
    expect((await bulkChangeStageAction(["not-an-id"], "WON")).ok).toBe(false);
    expect((await bulkChangeStageAction(Array.from({ length: 101 }, () => id), "WON")).ok).toBe(false);
    expect((await bulkChangeStageAction([id], "ARCHIVED")).ok).toBe(false);

    expect((await Inquiry.findById(lead._id))?.status).toBe("NEW");
    expect(await LeadActivity.countDocuments({})).toBe(0);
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
    for (const headers of [{ signedIn: false }, { origin: "https://evil.example.com" }]) {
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
    expect(await LeadImportBatch.findById(result.batchId).lean()).toMatchObject({ actor: ADMIN_ACTOR, createdCount: 1 });

    mockRequestHeaders({ signedIn: false });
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
