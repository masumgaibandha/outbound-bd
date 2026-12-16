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
import { Client } from "@/lib/models/client";
import { Payment } from "@/lib/models/payment";
import { RATE_LIMIT_COLLECTION } from "@/lib/masterclass/rate-limit";
import { GET } from "@/app/admin/(panel)/payments/export/route";
import { adminSession } from "../helpers/agency-admin-request";

function mockHeaders(signedIn: boolean) {
  const map = new Map<string, string>();
  adminSession.signedIn = signedIn;
  map.set("x-forwarded-for", "203.0.113.68");
  headersMock.mockResolvedValue({ get: (key: string) => map.get(key.toLowerCase()) ?? null });
}

function exportRequest(query = ""): Request {
  return new Request(`http://localhost:3000/admin/payments/export${query}`);
}

async function createTestClient() {
  return Client.create({
    name: "Alex Founder",
    company: "Acme Inc",
    email: "alex@acme.com",
    website: "https://acme.com",
    plan: "LAUNCH",
    monthlyAmountCents: 49900,
    currency: "USD",
    billingDayOfMonth: 1,
    startDate: new Date("2026-09-01"),
    status: "ACTIVE",
  });
}

describe("GET /admin/payments/export", () => {
  beforeEach(async () => {
    const connection = await connectToDatabase();
    await connection.connection.db?.collection(RATE_LIMIT_COLLECTION).deleteMany({});
    await Promise.all([Payment.deleteMany({}), Client.deleteMany({})]);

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

  it("returns a UTF-8 BOM-prefixed CSV for a signed-in admin", async () => {
    mockHeaders(true);
    const client = await createTestClient();
    await Payment.create({
      clientId: client._id,
      amountCents: 49900,
      currency: "USD",
      paidAt: new Date("2026-09-15"),
      method: "WISE",
      type: "MONTHLY",
    });

    const response = await GET(exportRequest());
    expect(response.status).toBe(200);

    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toContain("Acme Inc");
  });

  it("applies the same filters as the payments list (method)", async () => {
    mockHeaders(true);
    const client = await createTestClient();
    await Payment.create({
      clientId: client._id,
      amountCents: 19900,
      currency: "USD",
      paidAt: new Date("2026-09-01"),
      method: "STRIPE",
      type: "SETUP",
      reference: "stripe-ref",
    });
    await Payment.create({
      clientId: client._id,
      amountCents: 49900,
      currency: "USD",
      paidAt: new Date("2026-09-15"),
      method: "WISE",
      type: "MONTHLY",
      reference: "wise-ref",
    });

    const response = await GET(exportRequest("?method=STRIPE"));
    const text = await response.text();
    expect(text).toContain("stripe-ref");
    expect(text).not.toContain("wise-ref");
  });

  it("builds the filename from the date range", async () => {
    mockHeaders(true);
    const response = await GET(exportRequest("?from=2026-09-01&to=2026-09-30"));
    expect(response.headers.get("Content-Disposition")).toContain(
      "outboundbd-payments-2026-09-01-to-2026-09-30.csv",
    );
  });
});
