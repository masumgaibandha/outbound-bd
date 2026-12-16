// Must be the first import: points MONGODB_URI at an isolated in-memory
// instance before the session store and models are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
const cookieJar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  headers: headersMock,
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      if (options?.maxAge === 0) cookieJar.delete(name);
      else cookieJar.set(name, value);
    },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import {
  signOutAction,
  signOutEverywhereAction,
  signOutSessionAction,
} from "@/app/admin/(panel)/account/actions";
import { getAgencyAdminIdentity, requireAgencyAdmin } from "@/lib/agency-admin/admin-auth";
import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import { getAdminLoginEnv } from "@/lib/agency-admin/env";
import { NOT_AUTHORIZED_MESSAGE, SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { hashPassword } from "@/lib/agency-admin/password";
import { ADMIN_PATH_HEADER } from "@/lib/agency-admin/safe-next";
import { createAdminSession, listActiveAdminSessions, SESSION_TIMING } from "@/lib/agency-admin/session";
import { adminSessionCookieName } from "@/lib/agency-admin/session-cookie";
import { AdminSession } from "@/lib/models/admin-session";
import { connectToDatabase } from "@/lib/mongoose";

const HOST = "outbound-preview-abc123.vercel.app";
const ORIGIN = `https://${HOST}`;
const SECRET = "session-secret-for-tests-0123456789abcdef";
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

let passwordHash = "";
let otherPasswordHash = "";

function basicAuthHeader(user: string, password: string): string {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
}

function mockRequestHeaders(opts: { authorization?: string | null; origin?: string | null; path?: string } = {}) {
  const map = new Map<string, string>();
  if (opts.authorization) map.set("authorization", opts.authorization);
  const origin = opts.origin === undefined ? ORIGIN : opts.origin;
  if (origin) map.set("origin", origin);
  map.set("sec-fetch-site", "same-origin");
  map.set("x-forwarded-host", HOST);
  map.set("x-forwarded-proto", "https");
  map.set("x-forwarded-for", "203.0.113.20");
  if (opts.path) map.set(ADMIN_PATH_HEADER, opts.path);
  headersMock.mockResolvedValue({ get: (key: string) => map.get(key.toLowerCase()) ?? null });
}

function stubLoginEnv(mode: "basic" | "both" | "session", hash = passwordHash) {
  vi.stubEnv("ADMIN_AUTH_MODE", mode);
  vi.stubEnv("ADMIN_EMAIL", "masum@example.com");
  vi.stubEnv("ADMIN_PASSWORD_HASH", hash);
  vi.stubEnv("ADMIN_SESSION_SECRET", SECRET);
  vi.stubEnv("AGENCY_ADMIN_USER", "agency-admin");
  vi.stubEnv("AGENCY_ADMIN_PASSWORD", "correct-horse-battery-staple");
}

/** Creates a session record and puts its cookie in the jar, as a browser would hold it. */
async function signIn(input: { persistent?: boolean; now?: Date; userAgent?: string } = {}) {
  const env = getAdminLoginEnv();
  if (!env) throw new Error("login env not stubbed");
  const session = await createAdminSession(env, {
    persistent: input.persistent ?? false,
    userAgent: input.userAgent ?? "Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36",
    country: "BD",
    now: input.now,
  });
  cookieJar.set(adminSessionCookieName(), session.cookieValue);
  return session;
}

async function redirectTarget(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    const digest = String((error as { digest?: string }).digest ?? "");
    if (digest.startsWith("NEXT_REDIRECT")) return digest.split(";")[2];
    throw error;
  }
  throw new Error("expected a redirect");
}

beforeAll(async () => {
  await connectToDatabase();
  passwordHash = await hashPassword("correct horse battery staple", { N: 1024, r: 8, p: 1 });
  otherPasswordHash = await hashPassword("a brand new admin password", { N: 1024, r: 8, p: 1 });
});

beforeEach(async () => {
  await AdminSession.deleteMany({});
  cookieJar.clear();
  vi.unstubAllEnvs();
  mockRequestHeaders();
});

afterEach(() => {
  vi.unstubAllEnvs();
  headersMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("sign-in sessions", () => {
  it("stores only a hash of the session id, never the cookie value", async () => {
    stubLoginEnv("session");
    const session = await signIn();
    const record = await AdminSession.findOne().lean();
    const [id] = session.cookieValue.split(".");
    expect(record?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(record)).not.toContain(id);
  });

  it("signs in as Masum, and ignores a session cookie in basic mode", async () => {
    stubLoginEnv("session");
    await signIn();
    await expect(getAgencyAdminIdentity()).resolves.toMatchObject({ actor: "Masum", via: "session" });
    await expect(requireAgencyAdmin()).resolves.toBe("Masum");

    vi.stubEnv("ADMIN_AUTH_MODE", "");
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
  });

  it("ends a default session after 12 hours idle", async () => {
    stubLoginEnv("session");
    await signIn({ now: new Date(Date.now() - 11 * HOUR_MS) });
    await expect(getAgencyAdminIdentity()).resolves.not.toBeNull();

    cookieJar.clear();
    await signIn({ now: new Date(Date.now() - 13 * HOUR_MS) });
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
  });

  it("ends any session at its absolute limit, even while active", async () => {
    stubLoginEnv("session");
    const session = await signIn({ now: new Date(Date.now() - 6 * DAY_MS) });
    // Kept active: last seen just now.
    await AdminSession.updateOne({}, { $set: { lastSeenAt: new Date(), idleExpiresAt: session.expiresAt } });
    await expect(getAgencyAdminIdentity()).resolves.not.toBeNull();

    await AdminSession.updateOne({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
  });

  it("keeps a 'Keep me signed in' session for 7 days idle and 30 days in total", async () => {
    stubLoginEnv("session");
    const createdAt = new Date(Date.now() - 6 * DAY_MS);
    const session = await signIn({ persistent: true, now: createdAt });
    expect(session.expiresAt.getTime()).toBe(createdAt.getTime() + SESSION_TIMING.persistent.absoluteMs);
    await expect(getAgencyAdminIdentity()).resolves.not.toBeNull();

    cookieJar.clear();
    await signIn({ persistent: true, now: new Date(Date.now() - 8 * DAY_MS) });
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
  });

  it("refreshes the idle timer at most every 15 minutes", async () => {
    stubLoginEnv("session");
    await signIn({ now: new Date(Date.now() - 20 * 60 * 1000) });
    const before = await AdminSession.findOne().lean();
    await getAgencyAdminIdentity();
    const after = await AdminSession.findOne().lean();
    expect(after!.lastSeenAt.getTime()).toBeGreaterThan(before!.lastSeenAt.getTime());
    expect(after!.idleExpiresAt.getTime()).toBeGreaterThan(before!.idleExpiresAt.getTime());

    await getAgencyAdminIdentity();
    const again = await AdminSession.findOne().lean();
    expect(again!.lastSeenAt.getTime()).toBe(after!.lastSeenAt.getTime());
  });

  it("signs every session out when ADMIN_PASSWORD_HASH changes", async () => {
    stubLoginEnv("session");
    await signIn();
    await expect(getAgencyAdminIdentity()).resolves.not.toBeNull();

    vi.stubEnv("ADMIN_PASSWORD_HASH", otherPasswordHash);
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
    expect(await listActiveAdminSessions()).toEqual([]);
  });

  it("rejects a forged cookie and a cookie whose record was deleted", async () => {
    stubLoginEnv("session");
    cookieJar.set(adminSessionCookieName(), `${"A".repeat(43)}.${Date.now() + DAY_MS}.forged`);
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();

    await signIn();
    await AdminSession.deleteMany({});
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
  });

  it("fails closed when the sign-in env vars are missing or the secret is short", async () => {
    stubLoginEnv("session");
    await signIn();
    vi.stubEnv("ADMIN_SESSION_SECRET", "too-short");
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
    vi.stubEnv("ADMIN_SESSION_SECRET", "");
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
  });
});

describe("ADMIN_AUTH_MODE", () => {
  const basic = basicAuthHeader("agency-admin", "correct-horse-battery-staple");

  it("both: a session or the Basic credentials", async () => {
    stubLoginEnv("both");
    mockRequestHeaders({ authorization: basic });
    await expect(getAgencyAdminIdentity()).resolves.toEqual({ actor: "agency-admin", via: "basic" });

    mockRequestHeaders();
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
    await signIn();
    await expect(getAgencyAdminIdentity()).resolves.toMatchObject({ actor: "Masum", via: "session" });
  });

  it("session: the Basic credentials alone are refused", async () => {
    stubLoginEnv("session");
    mockRequestHeaders({ authorization: basic });
    await expect(getAgencyAdminIdentity()).resolves.toBeNull();
  });
});

describe("authorizeAgencyAdminAction with the sign-in page on", () => {
  it("answers 'session ended' when signed out, so the UI can open the sign-in dialog", async () => {
    stubLoginEnv("session");
    await expect(authorizeAgencyAdminAction()).resolves.toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });

    stubLoginEnv("both");
    await expect(authorizeAgencyAdminAction()).resolves.toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });

    vi.stubEnv("ADMIN_AUTH_MODE", "");
    await expect(authorizeAgencyAdminAction()).resolves.toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
  });

  it("passes a signed-in session with Masum as the actor, still checking the origin", async () => {
    stubLoginEnv("session");
    await signIn();
    await expect(authorizeAgencyAdminAction()).resolves.toEqual({ ok: true, actor: "Masum" });

    mockRequestHeaders({ origin: "https://evil.example.com" });
    await expect(authorizeAgencyAdminAction()).resolves.toMatchObject({ ok: false });
  });
});

describe("requireAdminPage", () => {
  it("redirects a signed-out page load to the sign-in page with that page as next", async () => {
    stubLoginEnv("session");
    mockRequestHeaders({ path: "/admin/leads?status=NEW" });
    await expect(redirectTarget(requireAdminPage())).resolves.toBe(
      "/admin/login?next=%2Fadmin%2Fleads%3Fstatus%3DNEW",
    );
  });

  it("returns the identity when signed in", async () => {
    stubLoginEnv("session");
    await signIn();
    await expect(requireAdminPage()).resolves.toMatchObject({ actor: "Masum", via: "session" });
  });

  it("in basic mode, still accepts the Basic credentials", async () => {
    vi.stubEnv("AGENCY_ADMIN_USER", "agency-admin");
    vi.stubEnv("AGENCY_ADMIN_PASSWORD", "correct-horse-battery-staple");
    mockRequestHeaders({ authorization: basicAuthHeader("agency-admin", "correct-horse-battery-staple") });
    await expect(requireAdminPage()).resolves.toEqual({ actor: "agency-admin", via: "basic" });
  });
});

describe("sign out", () => {
  const INITIAL = { ok: false, message: "" };

  it("signs this browser out: deletes its record, clears the cookie, goes to the sign-in page", async () => {
    stubLoginEnv("session");
    await signIn();
    const other = await createAdminSession(getAdminLoginEnv()!, { persistent: false, userAgent: "Other", country: null });
    expect(other).toBeDefined();

    await expect(redirectTarget(signOutAction())).resolves.toBe("/admin/login?signedOut=1");
    expect(cookieJar.size).toBe(0);
    expect(await AdminSession.countDocuments()).toBe(1);
  });

  it("refuses a sign-out posted from another site", async () => {
    stubLoginEnv("session");
    await signIn();
    mockRequestHeaders({ origin: "https://evil.example.com" });
    await expect(redirectTarget(signOutAction())).resolves.toBe("/admin");
    expect(await AdminSession.countDocuments()).toBe(1);
  });

  it("signs out another browser from the Account page and keeps this one", async () => {
    stubLoginEnv("session");
    await signIn();
    const env = getAdminLoginEnv()!;
    await createAdminSession(env, { persistent: true, userAgent: "Other phone", country: null });
    const sessions = await listActiveAdminSessions();
    expect(sessions).toHaveLength(2);
    const otherId = sessions.find((session) => session.userAgent === "Other phone")!.id;

    const formData = new FormData();
    formData.set("sessionId", otherId);
    await expect(signOutSessionAction(INITIAL, formData)).resolves.toEqual({ ok: true, message: "Signed out that session." });
    expect(await AdminSession.countDocuments()).toBe(1);
    await expect(getAgencyAdminIdentity()).resolves.not.toBeNull();
  });

  it("signing out this browser's own row goes to the sign-in page", async () => {
    stubLoginEnv("session");
    await signIn();
    const [own] = await listActiveAdminSessions();
    const formData = new FormData();
    formData.set("sessionId", own.id);
    await expect(redirectTarget(signOutSessionAction(INITIAL, formData))).resolves.toBe("/admin/login?signedOut=1");
    expect(cookieJar.size).toBe(0);
  });

  it("signs out everywhere, and needs a signed-in admin to do it", async () => {
    stubLoginEnv("session");
    await expect(signOutEverywhereAction()).resolves.toEqual({
      ok: false,
      message: SESSION_EXPIRED_MESSAGE,
    });

    await signIn();
    await createAdminSession(getAdminLoginEnv()!, { persistent: false, userAgent: "Other", country: null });
    await expect(redirectTarget(signOutEverywhereAction())).resolves.toBe(
      "/admin/login?signedOut=1",
    );
    expect(await AdminSession.countDocuments()).toBe(0);
    expect(cookieJar.size).toBe(0);
  });
});
