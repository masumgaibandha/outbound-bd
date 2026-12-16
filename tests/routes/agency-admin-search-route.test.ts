// Must be the first import: it sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts / admin-auth.ts are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);

import { GET } from "@/app/admin/(panel)/search/route";
import { BlogPost } from "@/lib/models/blog-post";
import { Client } from "@/lib/models/client";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";
import type { SearchGroup } from "@/lib/agency-admin/search";
import { adminSession } from "../helpers/agency-admin-request";

function signIn(signedIn: boolean) {
  adminSession.signedIn = signedIn;
  headersMock.mockResolvedValue({ get: () => null });
}

async function search(q: string): Promise<{ status: number; groups?: SearchGroup[]; cache: string | null }> {
  const response = await GET(new Request(`http://localhost:3000/admin/search?q=${encodeURIComponent(q)}`));
  const body = (await response.json()) as { groups?: SearchGroup[] };
  return { status: response.status, groups: body.groups, cache: response.headers.get("Cache-Control") };
}

beforeAll(async () => {
  await connectToDatabase();
  const lead = await Inquiry.create({
    source: "manual",
    name: "Acme Founder",
    email: "founder@acme.io",
    company: "Acme Rockets",
    status: "REPLIED",
  });
  await Inquiry.create({ source: "manual", name: "Other Person", email: "other@example.com", status: "NEW" });
  await Client.create({
    name: "Ana",
    company: "Acme Rockets Ltd",
    email: "ana@acme.io",
    website: "https://acme.io",
    plan: "LAUNCH",
    monthlyAmountCents: 49_900,
    currency: "USD",
    billingDayOfMonth: 1,
    startDate: new Date("2026-09-01"),
    status: "ACTIVE",
  });
  await LeadActivity.create({
    leadId: lead._id,
    type: "mailbox-order",
    actor: "website",
    details: { Reference: "MO-ACME22", "Total inboxes": "12" },
  });
  await BlogPost.create({
    title: "How Acme books calls",
    slug: "acme-books-calls",
    summary: "A case study.",
    categorySlug: "case-studies",
    status: "DRAFT",
    publishedAt: new Date("2026-10-01"),
  });
});

afterEach(() => {
  headersMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("GET /admin/search", () => {
  it("refuses a signed-out request without searching", async () => {
    signIn(false);
    const result = await search("acme");
    expect(result.status).toBe(401);
    expect(result.groups).toBeUndefined();
    expect(result.cache).toContain("no-store");
  });

  it("returns nothing for a query shorter than 2 characters", async () => {
    signIn(true);
    expect((await search("a")).groups).toEqual([]);
  });

  it("finds leads, clients and blog posts, grouped by type, with only what the palette shows", async () => {
    signIn(true);
    const result = await search("acme");
    expect(result.status).toBe(200);
    expect(result.cache).toContain("no-store");
    const groups = result.groups ?? [];
    expect(groups.map((group) => group.label)).toEqual(["Leads", "Clients", "Blog posts"]);
    const lead = groups[0].results[0];
    expect(lead).toEqual({
      id: expect.any(String),
      title: "Acme Founder",
      subtitle: "Acme Rockets · founder@acme.io · Replied",
      href: expect.stringMatching(/^\/admin\/leads\/[0-9a-f]{24}$/),
    });
    expect(groups[1].results[0]).toMatchObject({ title: "Acme Rockets Ltd", href: expect.stringMatching(/^\/admin\/clients\//) });
    expect(groups[2].results[0]).toMatchObject({ title: "How Acme books calls", subtitle: "Draft · /blog/acme-books-calls" });
  });

  it("finds an inbox order by its MO- reference, case ignored", async () => {
    signIn(true);
    const groups = (await search("mo-acm")).groups ?? [];
    expect(groups.map((group) => group.label)).toEqual(["Inbox orders"]);
    expect(groups[0].results[0]).toMatchObject({ title: "MO-ACME22", subtitle: "Acme Rockets · 12 inboxes" });
  });

  it("treats regex characters as plain text", async () => {
    signIn(true);
    expect((await search(".*")).groups).toEqual([]);
  });
});
