// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` in mockAdminRequestHeaders() decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);

const revalidatePathMock = vi.hoisted(() => vi.fn());
const updateTagMock = vi.hoisted(() => vi.fn());
// unstable_cache passes straight through, so every read hits the database.
vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
  updateTag: updateTagMock,
  unstable_cache: (fn: () => Promise<unknown>) => fn,
}));

import { updateClientAction, updateClientWorkspaceAction } from "@/app/admin/(panel)/clients/actions";
import { ORIGIN_REJECTED_MESSAGE, SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";
import { computeWorkspaceCapacity } from "@/lib/infrastructure/capacity";
import { getAdminWorkspaceCapacity, getWorkspaceUsage } from "@/lib/infrastructure/capacity-repository";
import { getPublicInfrastructure } from "@/lib/infrastructure/get-public-infrastructure";
import { RATE_LIMIT_COLLECTION } from "@/lib/masterclass/rate-limit";
import { Client } from "@/lib/models/client";
import { SiteContent } from "@/lib/models/site-content";
import { connectToDatabase } from "@/lib/mongoose";
import { INFRASTRUCTURE_DEFAULT, infrastructureContentSchema } from "@/lib/site-content/infrastructure";
import { mockAdminRequestHeaders } from "../helpers/agency-admin-request";

let clientCounter = 0;
async function makeClient(overrides: Record<string, unknown> = {}) {
  clientCounter += 1;
  const client = await Client.create({
    name: "Alex",
    company: `Acme ${clientCounter}`,
    email: `alex${clientCounter}@acme.com`,
    website: "https://acme.com",
    plan: "LAUNCH",
    monthlyAmountCents: 49_900,
    billingDayOfMonth: 1,
    startDate: new Date("2026-09-01T00:00:00Z"),
    status: "ACTIVE",
    ...overrides,
  });
  return String(client._id);
}

function workspaceForm(values: { assigned?: boolean; name?: string; activeLeads?: string }) {
  const formData = new FormData();
  if (values.assigned) formData.set("assigned", "on");
  formData.set("name", values.name ?? "");
  formData.set("activeLeads", values.activeLeads ?? "5000");
  return formData;
}

beforeAll(async () => {
  await connectToDatabase();
  await Promise.all([Client.init(), SiteContent.init()]);
});

beforeEach(async () => {
  const connection = await connectToDatabase();
  await Promise.all([
    Client.deleteMany({}),
    SiteContent.deleteMany({}),
    connection.connection.db?.collection(RATE_LIMIT_COLLECTION).deleteMany({}),
  ]);
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllEnvs();
  headersMock.mockReset();
  revalidatePathMock.mockReset();
  updateTagMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("computeWorkspaceCapacity", () => {
  it("offers total minus reserved and stays open below both limits", () => {
    const capacity = computeWorkspaceCapacity(INFRASTRUCTURE_DEFAULT, { workspacesUsed: 17, leadsAllocated: 95_000 });
    expect(capacity).toMatchObject({ workspacesForClients: 18, addonAvailable: true, closedReasons: [] });
  });

  it("closes when every client workspace is used", () => {
    const capacity = computeWorkspaceCapacity(INFRASTRUCTURE_DEFAULT, { workspacesUsed: 18, leadsAllocated: 10_000 });
    expect(capacity.addonAvailable).toBe(false);
    expect(capacity.closedReasons).toEqual(["workspaces-full"]);
  });

  it("closes when less than one workspace's leads is left in the pool", () => {
    const capacity = computeWorkspaceCapacity(INFRASTRUCTURE_DEFAULT, { workspacesUsed: 3, leadsAllocated: 95_001 });
    expect(capacity.closedReasons).toEqual(["lead-pool-full"]);
  });

  it("closes when paused by hand, whatever the counts", () => {
    const capacity = computeWorkspaceCapacity({ ...INFRASTRUCTURE_DEFAULT, addonPaused: true }, {
      workspacesUsed: 0,
      leadsAllocated: 0,
    });
    expect(capacity.closedReasons).toEqual(["paused"]);
  });

  it("reads a block saved before the capacity settings existed, with their defaults", () => {
    const parsed = infrastructureContentSchema.parse({
      inboxPriceCents: 250,
      inboxMinimum: 5,
      domainPricePerYearCents: 1400,
      workspacePriceCents: 2900,
      workspaceActiveLeads: 5000,
    });
    expect(parsed).toEqual(INFRASTRUCTURE_DEFAULT);
  });

  it("refuses more reserved workspaces than total", () => {
    const result = infrastructureContentSchema.safeParse({ ...INFRASTRUCTURE_DEFAULT, totalWorkspaces: 1, reservedWorkspaces: 2 });
    expect(result.success).toBe(false);
  });
});

describe("workspace usage", () => {
  it("counts assigned clients that aren't Ended, and sums their leads", async () => {
    await makeClient({ sendingWorkspace: { assigned: true, activeLeads: 5000 } });
    await makeClient({ status: "PAUSED", sendingWorkspace: { assigned: true, activeLeads: 7000 } });
    await makeClient({ status: "ENDED", sendingWorkspace: { assigned: true, activeLeads: 9000 } });
    await makeClient({ sendingWorkspace: { assigned: false, activeLeads: 5000 } });
    await makeClient();
    expect(await getWorkspaceUsage()).toEqual({ workspacesUsed: 2, leadsAllocated: 12_000 });
    expect(await getAdminWorkspaceCapacity()).toMatchObject({ workspacesUsed: 2, workspacesForClients: 18, activeLeadPool: 100_000 });
  });

  it("public pages see the add-on full once 18 workspaces are taken, or when paused", async () => {
    for (let i = 0; i < 17; i += 1) await makeClient({ sendingWorkspace: { assigned: true, activeLeads: 1000 } });
    expect((await getPublicInfrastructure()).workspaceAvailable).toBe(true);

    await makeClient({ sendingWorkspace: { assigned: true, activeLeads: 1000 } });
    expect((await getPublicInfrastructure()).workspaceAvailable).toBe(false);

    await Client.deleteMany({});
    await SiteContent.create({ key: "infrastructure", data: { ...INFRASTRUCTURE_DEFAULT, addonPaused: true }, version: 1 });
    const paused = await getPublicInfrastructure();
    expect(paused.workspaceAvailable).toBe(false);
    expect(paused.infrastructure.addonPaused).toBe(true);
  });
});

describe("updateClientWorkspaceAction", () => {
  it("assigns a workspace and refreshes the public add-on pages", async () => {
    const id = await makeClient();
    mockAdminRequestHeaders(headersMock);
    const result = await updateClientWorkspaceAction(id, { ok: true, message: "" }, workspaceForm({
      assigned: true,
      name: "Acme sending",
      activeLeads: "7,500",
    }));
    expect(result).toEqual({ ok: true, message: "Workspace saved." });
    const saved = await Client.findById(id).lean<{ sendingWorkspace: unknown }>();
    expect(saved?.sendingWorkspace).toEqual({ assigned: true, name: "Acme sending", activeLeads: 7500 });
    expect(updateTagMock).toHaveBeenCalledWith("workspace-capacity");
    expect(revalidatePathMock).toHaveBeenCalledWith("/pricing");
    expect(revalidatePathMock).toHaveBeenCalledWith("/services/cold-email-outreach");
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin");
  });

  it("releases a workspace when unticked", async () => {
    const id = await makeClient({ sendingWorkspace: { assigned: true, activeLeads: 5000 } });
    mockAdminRequestHeaders(headersMock);
    const result = await updateClientWorkspaceAction(id, { ok: true, message: "" }, workspaceForm({ assigned: false }));
    expect(result.message).toBe("Workspace released.");
    expect(await getWorkspaceUsage()).toEqual({ workspacesUsed: 0, leadsAllocated: 0 });
  });

  it("rejects bad leads, signed-out requests and cross-origin calls without saving", async () => {
    const id = await makeClient();
    mockAdminRequestHeaders(headersMock);
    const bad = await updateClientWorkspaceAction(id, { ok: true, message: "" }, workspaceForm({ assigned: true, activeLeads: "lots" }));
    expect(bad.ok).toBe(false);

    mockAdminRequestHeaders(headersMock, { signedIn: false });
    expect(await updateClientWorkspaceAction(id, { ok: true, message: "" }, workspaceForm({ assigned: true }))).toEqual({
      ok: false,
      message: SESSION_EXPIRED_MESSAGE,
    });
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example" });
    expect(await updateClientWorkspaceAction(id, { ok: true, message: "" }, workspaceForm({ assigned: true }))).toEqual({
      ok: false,
      message: ORIGIN_REJECTED_MESSAGE,
    });
    expect((await Client.findById(id).lean<{ sendingWorkspace?: unknown }>())?.sendingWorkspace).toBeUndefined();
    expect(updateTagMock).not.toHaveBeenCalled();
  });

  it("ending a client with a workspace refreshes capacity", async () => {
    const id = await makeClient({ sendingWorkspace: { assigned: true, activeLeads: 5000 } });
    mockAdminRequestHeaders(headersMock);
    const formData = new FormData();
    for (const [key, value] of Object.entries({
      name: "Alex",
      company: "Acme",
      email: "alex@acme.com",
      website: "https://acme.com",
      plan: "LAUNCH",
      monthlyAmountCents: "499.00",
      billingDayOfMonth: "1",
      startDate: "2026-09-01",
      status: "ENDED",
    })) {
      formData.set(key, value);
    }
    expect((await updateClientAction(id, { ok: true, message: "" }, formData)).ok).toBe(true);
    expect(updateTagMock).toHaveBeenCalledWith("workspace-capacity");
    expect(await getWorkspaceUsage()).toEqual({ workspacesUsed: 0, leadsAllocated: 0 });
  });
});
