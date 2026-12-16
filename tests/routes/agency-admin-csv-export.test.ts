// Must be the first import — sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts / admin-auth.ts are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` in mockAdminRequestHeaders() decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);

import { connectToDatabase } from "@/lib/mongoose";
import { Inquiry } from "@/lib/models/inquiry";
import { RATE_LIMIT_COLLECTION } from "@/lib/masterclass/rate-limit";
import { GET } from "@/app/admin/(panel)/leads/export/route";
import { adminSession } from "../helpers/agency-admin-request";

function mockHeaders(signedIn: boolean) {
  const map = new Map<string, string>();
  adminSession.signedIn = signedIn;
  map.set("x-forwarded-for", "203.0.113.66");
  headersMock.mockResolvedValue({ get: (key: string) => map.get(key.toLowerCase()) ?? null });
}

function exportRequest(query = ""): Request {
  return new Request(`http://localhost:3000/admin/leads/export${query}`);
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

describe("GET /admin/leads/export", () => {
  beforeEach(async () => {
    const connection = await connectToDatabase();
    await connection.connection.db?.collection(RATE_LIMIT_COLLECTION).deleteMany({});
    await Inquiry.deleteMany({});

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

  it("rejects an unauthenticated request with 401", async () => {
    mockHeaders(false);
    const response = await GET(exportRequest());
    expect(response.status).toBe(401);
  });


  it("returns a UTF-8 BOM-prefixed CSV with the correct headers for a signed-in admin", async () => {
    mockHeaders(true);
    await createLead();

    const response = await GET(exportRequest());
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/csv");
    expect(response.headers.get("Content-Disposition")).toContain("attachment");

    // `Response.text()` decodes via `TextDecoder`, which strips a leading
    // BOM by default — inspect the raw bytes instead to actually prove it's
    // there on the wire (which is what Excel needs).
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toContain("Test Lead");
  });

  it("exports every filtered row, not just one page", async () => {
    mockHeaders(true);
    for (let i = 0; i < 30; i++) {
      await createLead({ email: `lead-${i}@example.com` });
    }

    const response = await GET(exportRequest());
    const text = await response.text();
    const dataLines = text.split("\r\n").filter((line) => line.includes("@example.com"));
    expect(dataLines).toHaveLength(30);
  });

  it("applies the same filters as the leads list (status)", async () => {
    mockHeaders(true);
    await createLead({ email: "won@example.com", status: "WON" });
    await createLead({ email: "new@example.com", status: "NEW" });

    const response = await GET(exportRequest("?status=WON"));
    const text = await response.text();
    expect(text).toContain("won@example.com");
    expect(text).not.toContain("new@example.com");
  });

  it("applies a saved view (open leaves out Won and Lost)", async () => {
    mockHeaders(true);
    await createLead({ email: "won@example.com", status: "WON" });
    await createLead({ email: "open@example.com", status: "REPLIED" });

    const text = await (await GET(exportRequest("?view=open"))).text();
    expect(text).toContain("open@example.com");
    expect(text).not.toContain("won@example.com");
  });

  it("exports exactly the selected leads with ids, and refuses a bad selection", async () => {
    mockHeaders(true);
    const a = await createLead({ email: "a@example.com" });
    await createLead({ email: "b@example.com" });
    const c = await createLead({ email: "c@example.com", status: "WON" });

    const response = await GET(exportRequest(`?ids=${a._id}&ids=${c._id}&status=NEW`));
    const text = await response.text();
    expect(text).toContain("a@example.com");
    expect(text).toContain("c@example.com");
    expect(text).not.toContain("b@example.com");
    expect(response.headers.get("Content-Disposition")).toContain("outboundbd-leads-selected.csv");

    expect((await GET(exportRequest("?ids=nope"))).status).toBe(400);
  });

  it("refuses a selection export when signed out", async () => {
    mockHeaders(false);
    const a = await createLead();
    expect((await GET(exportRequest(`?ids=${a._id}`))).status).toBe(401);
  });

  it("builds the filename from the date range", async () => {
    mockHeaders(true);
    const response = await GET(exportRequest("?from=2026-09-01&to=2026-09-30"));
    expect(response.headers.get("Content-Disposition")).toContain(
      "outboundbd-leads-2026-09-01-to-2026-09-30.csv",
    );
  });
});
