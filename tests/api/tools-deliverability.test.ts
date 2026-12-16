// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// No real DNS, Turnstile or email in this suite.
const runCheckMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tools/deliverability/check", () => ({ runDeliverabilityCheck: runCheckMock }));

const turnstileMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/masterclass/turnstile", () => ({
  validateTurnstileToken: turnstileMock,
  getAllowedTurnstileHostnames: () => ["localhost"],
}));

const sendMock = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendMock };
  },
}));

import { POST as checkPOST } from "@/app/api/tools/deliverability-check/route";
import { POST as reportPOST } from "@/app/api/tools/deliverability-report/route";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { ToolCheck } from "@/lib/models/tool-check";
import { ToolDailyCount } from "@/lib/models/tool-daily-count";
import { connectToDatabase } from "@/lib/mongoose";
import { SCORING_VERSION, type DeliverabilityResult } from "@/lib/tools/deliverability/result";

function fakeResult(domain: string): DeliverabilityResult {
  return {
    domain,
    checkedAt: new Date().toISOString(),
    score: 72,
    domainFound: true,
    sections: [
      { key: "spf", name: "SPF", status: "pass", summary: "One valid SPF record.", details: ["v=spf1 ~all"] },
      { key: "dmarc", name: "DMARC", status: "partial", summary: "DMARC is set up.", details: [], fix: "Add rua." },
      { key: "dkim", name: "DKIM", status: "partial", summary: "Not found on common selectors.", details: [], fix: "Turn on DKIM." },
      { key: "mx", name: "MX (mail server)", status: "pass", summary: "Mail server found.", details: [] },
      {
        key: "blocklists",
        name: "Blocklists",
        status: "not-checked",
        summary: "Not checked here, run it on check.spamhaus.org.",
        details: [],
        link: { label: "check.spamhaus.org", href: "https://check.spamhaus.org/" },
      },
    ],
  };
}

function post(path: string, body: unknown, ip = "198.51.100.20") {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

async function runCheck(domain: string, ip?: string) {
  const response = await checkPOST(post("/api/tools/deliverability-check", { domain }, ip));
  return { response, json: await response.json() };
}

function reportBody(resultId: string, overrides: Record<string, unknown> = {}) {
  return { resultId, name: "Rina Owner", email: "Rina@Brightco.com", marketingConsent: false, turnstileToken: "tok", ...overrides };
}

beforeAll(async () => {
  await connectToDatabase();
});

beforeEach(async () => {
  vi.stubEnv("TOOLS_RATE_LIMIT_SECRET", "test-tools-secret");
  vi.stubEnv("TURNSTILE_SECRET_KEY", "not-a-cloudflare-test-key");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  runCheckMock.mockReset().mockImplementation(async (domain: string) => fakeResult(domain));
  turnstileMock.mockReset().mockResolvedValue({ ok: true });
  sendMock.mockReset().mockResolvedValue({ data: { id: "email_1" }, error: null });
  const db = mongoose.connection.db!;
  await Promise.all([
    Inquiry.deleteMany({}),
    LeadActivity.deleteMany({}),
    ToolCheck.deleteMany({}),
    ToolDailyCount.deleteMany({}),
    db.collection("masterclass_rate_limits").deleteMany({}),
  ]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("POST /api/tools/deliverability-check", () => {
  it("normalises the domain, runs the check and stores the result", async () => {
    const { response, json } = await runCheck("https://www.Acme.com/about");
    expect(response.status).toBe(200);
    expect(json).toMatchObject({ ok: true, cached: false, result: { domain: "acme.com", score: 72 } });
    expect(json.resultId).toMatch(/^[A-Za-z0-9_-]{16,}$/);
    expect(runCheckMock).toHaveBeenCalledWith("acme.com");
    const stored = await ToolCheck.findOne({ publicId: json.resultId }).lean();
    expect(stored).toMatchObject({ tool: "deliverability-checker", domain: "acme.com", score: 72, scoringVersion: SCORING_VERSION });
  });

  it("rejects bad input without running anything", async () => {
    for (const domain of ["localhost", "10.0.0.1", "printer.local", "acme", ""]) {
      const { response } = await runCheck(domain);
      expect(response.status).toBe(400);
    }
    expect(runCheckMock).not.toHaveBeenCalled();
  });

  it("reuses a domain's result for 10 minutes", async () => {
    const first = await runCheck("acme.com");
    const second = await runCheck("ACME.com", "203.0.113.9");
    expect(second.json).toMatchObject({ ok: true, cached: true, resultId: first.json.resultId });
    expect(runCheckMock).toHaveBeenCalledTimes(1);

    await ToolCheck.updateOne({ publicId: first.json.resultId }, { $set: { createdAt: new Date(Date.now() - 11 * 60 * 1000) } });
    const third = await runCheck("acme.com");
    expect(third.json.cached).toBe(false);
    expect(runCheckMock).toHaveBeenCalledTimes(2);
  });

  it("checks again instead of reusing a result scored under an older scoring version", async () => {
    const first = await runCheck("acme.com");
    await ToolCheck.updateOne({ publicId: first.json.resultId }, { $set: { scoringVersion: SCORING_VERSION - 1 } });
    await ToolCheck.collection.insertOne({
      publicId: "legacyResultWithoutVersion1",
      tool: "deliverability-checker",
      domain: "acme.com",
      result: fakeResult("acme.com"),
      score: 50,
      createdAt: new Date(),
    });
    const second = await runCheck("acme.com");
    expect(second.json.cached).toBe(false);
    expect(second.json.resultId).not.toBe(first.json.resultId);
    expect(runCheckMock).toHaveBeenCalledTimes(2);
  });

  it("allows 10 checks per 10 minutes per IP", async () => {
    for (let i = 0; i < 10; i += 1) {
      const { response } = await runCheck(`site${i}.com`, "198.51.100.77");
      expect(response.status).toBe(200);
    }
    const { response } = await runCheck("site10.com", "198.51.100.77");
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBeTruthy();
    const other = await runCheck("site10.com", "198.51.100.78");
    expect(other.response.status).toBe(200);
  });

  it("refuses to run in production without TOOLS_RATE_LIMIT_SECRET", async () => {
    vi.stubEnv("TOOLS_RATE_LIMIT_SECRET", "");
    vi.stubEnv("NODE_ENV", "production");
    const { response } = await runCheck("acme.com");
    expect(response.status).toBe(503);
    expect(runCheckMock).not.toHaveBeenCalled();
  });

  it("counts every check answered, a reused result too, in today's counter and nothing else", async () => {
    await runCheck("acme.com");
    await runCheck("acme.com", "203.0.113.9");
    await runCheck("localhost");
    const counters = await ToolDailyCount.find().lean();
    expect(counters).toHaveLength(1);
    expect(counters[0]).toMatchObject({ tool: "deliverability-checker", checks: 2 });
    expect(counters[0].day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Object.keys(counters[0]).sort()).toEqual(["_id", "checks", "day", "tool", "updatedAt"]);
  });

  it("still answers when the counter can't be written", async () => {
    const spy = vi.spyOn(ToolDailyCount, "updateOne").mockRejectedValueOnce(new Error("db down"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { response, json } = await runCheck("acme.com");
    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(errors).toHaveBeenCalledWith(expect.stringContaining("tool_daily_count_failed"));
    spy.mockRestore();
    errors.mockRestore();
  });

  it("stores results with a 24 hour TTL", async () => {
    await ToolCheck.syncIndexes();
    const indexes = await ToolCheck.collection.indexes();
    expect(indexes.find((index) => index.name === "ttl_created_at")?.expireAfterSeconds).toBe(86_400);
  });
});

describe("POST /api/tools/deliverability-report", () => {
  it("creates a free-tool lead and emails the PDF, with no download link", async () => {
    const { json: check } = await runCheck("acme.com");
    const response = await reportPOST(post("/api/tools/deliverability-report", reportBody(check.resultId, { marketingConsent: true })));
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json).toEqual({ ok: true });

    expect(turnstileMock).toHaveBeenCalledWith(expect.objectContaining({ token: "tok", expectedAction: "deliverability_report" }));

    const lead = await Inquiry.findOne({ email: "rina@brightco.com" }).lean();
    expect(lead).toMatchObject({
      name: "Rina Owner",
      source: "free-tool",
      channel: "free-tool",
      tool: "deliverability-checker",
      toolResultId: check.resultId,
      domain: "acme.com",
      status: "NEW",
      marketingConsent: true,
    });
    expect(lead?.marketingConsentAt).toBeInstanceOf(Date);
    const activity = await LeadActivity.findOne({ leadId: lead?._id }).lean();
    expect(activity).toMatchObject({ type: "tool-report", actor: "website" });
    expect(activity?.details).toMatchObject({ Domain: "acme.com", Score: "72/100" });

    expect(sendMock).toHaveBeenCalledTimes(1);
    const email = sendMock.mock.calls[0][0];
    expect(email.to).toBe("rina@brightco.com");
    expect(email.attachments[0].filename).toBe("deliverability-report-acme.com.pdf");
    expect(Buffer.from(email.attachments[0].content).subarray(0, 5).toString()).toBe("%PDF-");

    const stored = await ToolCheck.findOne({ publicId: check.resultId }).lean<Record<string, unknown>>();
    expect(stored).not.toHaveProperty("downloadToken");
  }, 30_000);

  it("updates an open lead with the same email without changing its channel or clearing consent", async () => {
    const existing = await Inquiry.create({
      name: "Rina Owner",
      email: "rina@brightco.com",
      source: "manual",
      channel: "linkedin",
      status: "CONTACTED",
      marketingConsent: true,
      marketingConsentAt: new Date("2026-11-01T00:00:00Z"),
    });
    const { json: check } = await runCheck("brightco.com");
    const response = await reportPOST(post("/api/tools/deliverability-report", reportBody(check.resultId)));
    expect(response.status).toBe(200);

    expect(await Inquiry.countDocuments({})).toBe(1);
    const lead = await Inquiry.findById(existing._id).lean();
    expect(lead).toMatchObject({
      channel: "linkedin",
      source: "manual",
      status: "CONTACTED",
      tool: "deliverability-checker",
      toolResultId: check.resultId,
      domain: "brightco.com",
      marketingConsent: true,
    });
    expect(lead?.marketingConsentAt?.toISOString()).toBe("2026-11-01T00:00:00.000Z");
    expect(await LeadActivity.countDocuments({ leadId: existing._id, type: "tool-report" })).toBe(1);
  }, 30_000);

  it("reports an error, and offers no download, when the email fails", async () => {
    sendMock.mockResolvedValue({ data: null, error: { name: "validation_error", message: "x" } });
    const { json: check } = await runCheck("acme.com");
    const response = await reportPOST(post("/api/tools/deliverability-report", reportBody(check.resultId)));
    const json = await response.json();
    expect(response.status).toBe(502);
    expect(json).toMatchObject({ ok: false, message: expect.stringContaining("couldn't send your report") });
    expect(json).not.toHaveProperty("downloadUrl");
    // The request is still recorded in the CRM.
    expect(await Inquiry.countDocuments({ email: "rina@brightco.com" })).toBe(1);
  }, 30_000);

  it("allows 3 reports per hour per email", async () => {
    const { json: check } = await runCheck("acme.com");
    for (let i = 0; i < 3; i += 1) {
      const response = await reportPOST(post("/api/tools/deliverability-report", reportBody(check.resultId)));
      expect(response.status).toBe(200);
    }
    const blocked = await reportPOST(
      post("/api/tools/deliverability-report", reportBody(check.resultId, { email: "RINA@brightco.com" })),
    );
    expect(blocked.status).toBe(429);
  }, 60_000);

  it("rejects a failed security check, bad fields and an expired result", async () => {
    const { json: check } = await runCheck("acme.com");

    turnstileMock.mockResolvedValueOnce({ ok: false, reason: "TOKEN_INVALID" });
    const badToken = await reportPOST(post("/api/tools/deliverability-report", reportBody(check.resultId)));
    expect(badToken.status).toBe(400);

    const noToken = await reportPOST(post("/api/tools/deliverability-report", reportBody(check.resultId, { turnstileToken: "" })));
    expect(noToken.status).toBe(400);

    const badEmail = await reportPOST(post("/api/tools/deliverability-report", reportBody(check.resultId, { email: "nope" })));
    expect(badEmail.status).toBe(400);
    expect((await badEmail.json()).fieldErrors.email).toBeTruthy();

    const expired = await reportPOST(post("/api/tools/deliverability-report", reportBody("A".repeat(22))));
    expect(expired.status).toBe(404);

    expect(await Inquiry.countDocuments({})).toBe(0);
    expect(sendMock).not.toHaveBeenCalled();
  });
});
