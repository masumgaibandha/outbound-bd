// Must be the first import: points MONGODB_URI at an isolated in-memory
// instance before the sign-in code and models are imported.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Real Resend is never called in this suite.
const sendMock = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendMock };
  },
}));

const headersMock = vi.hoisted(() => vi.fn());
const cookieJar = vi.hoisted(() => new Map<string, { value: string; options?: Record<string, unknown> }>());
vi.mock("next/headers", () => ({
  headers: headersMock,
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)!.value } : undefined),
    set: (name: string, value: string, options?: Record<string, unknown>) => {
      if (options?.maxAge === 0) cookieJar.delete(name);
      else cookieJar.set(name, { value, options });
    },
  }),
}));

import { signInAction, signInAgainAction } from "@/app/admin/login/actions";
import {
  INVALID_CREDENTIALS_MESSAGE,
  SIGN_IN_UNAVAILABLE_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
  attemptAdminSignIn,
} from "@/lib/agency-admin/login";
import { hashLoginIp, LOGIN_LIMITS } from "@/lib/agency-admin/login-throttle";
import { ORIGIN_REJECTED_MESSAGE } from "@/lib/agency-admin/messages";
import { hashPassword } from "@/lib/agency-admin/password";
import { adminSessionCookieName } from "@/lib/agency-admin/session-cookie";
import { AdminKnownDevice } from "@/lib/models/admin-known-device";
import { AdminLoginFailure, AdminLoginLock } from "@/lib/models/admin-login-throttle";
import { AdminSession } from "@/lib/models/admin-session";
import { connectToDatabase } from "@/lib/mongoose";

const HOST = "outboundbd.com";
const ORIGIN = `https://${HOST}`;
const EMAIL = "masum@example.com";
const PASSWORD = "correct horse battery staple";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";
const INITIAL = { ok: false, message: "" };

let passwordHash = "";

function mockRequestHeaders(opts: { ip?: string; origin?: string; userAgent?: string } = {}) {
  const map = new Map<string, string>([
    ["origin", opts.origin ?? ORIGIN],
    ["sec-fetch-site", "same-origin"],
    ["x-forwarded-host", HOST],
    ["x-forwarded-proto", "https"],
    ["x-forwarded-for", opts.ip ?? "203.0.113.10"],
    ["user-agent", opts.userAgent ?? CHROME],
    ["x-vercel-ip-country", "BD"],
  ]);
  headersMock.mockResolvedValue({ get: (key: string) => map.get(key.toLowerCase()) ?? null });
}

function form(fields: { email?: string; password?: string; keep?: boolean; next?: string } = {}) {
  const data = new FormData();
  data.set("email", fields.email ?? EMAIL);
  data.set("password", fields.password ?? PASSWORD);
  if (fields.keep) data.set("keep", "on");
  if (fields.next !== undefined) data.set("next", fields.next);
  return data;
}

function alerts(kind: "new-device" | "lockout") {
  return sendMock.mock.calls.filter(([, options]) => String(options?.idempotencyKey).startsWith(`admin-login-alert-${kind}-`));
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
  passwordHash = await hashPassword(PASSWORD, { N: 1024, r: 8, p: 1 });
});

beforeEach(async () => {
  await Promise.all([
    AdminSession.deleteMany({}),
    AdminKnownDevice.deleteMany({}),
    AdminLoginFailure.deleteMany({}),
    AdminLoginLock.deleteMany({}),
  ]);
  cookieJar.clear();
  sendMock.mockReset();
  sendMock.mockResolvedValue({ data: { id: "email_1" }, error: null });
  vi.unstubAllEnvs();
  vi.stubEnv("ADMIN_EMAIL", "Masum@Example.com");
  vi.stubEnv("ADMIN_PASSWORD_HASH", passwordHash);
  vi.stubEnv("ADMIN_SESSION_SECRET", "session-secret-for-tests-0123456789abcdef");
  vi.stubEnv("RESEND_API_KEY", "test-resend-key");
  vi.stubEnv("RESEND_FROM_EMAIL", "Outbound BD <notifications@updates.outboundbd.com>");
  vi.stubEnv("CONTACT_NOTIFICATION_EMAIL", "hello@outboundbd.com");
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

describe("attemptAdminSignIn", () => {
  it("signs in with the right email (any case) and password: a session record and an HttpOnly, Lax cookie that ends with the browser", async () => {
    await expect(attemptAdminSignIn(form({ email: " MASUM@example.com " }))).resolves.toEqual({ ok: true });

    expect(await AdminSession.countDocuments()).toBe(1);
    const cookie = cookieJar.get(adminSessionCookieName());
    expect(cookie?.value).toMatch(/^[A-Za-z0-9_-]{43}\.\d{13}\.[A-Za-z0-9_-]+$/);
    expect(cookie?.options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(cookie?.options).not.toHaveProperty("expires");
  });

  it("'Keep me signed in' gives a 30-day cookie", async () => {
    await attemptAdminSignIn(form({ keep: true }));
    const expires = cookieJar.get(adminSessionCookieName())?.options?.expires as Date;
    const days = (expires.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);
  });

  it("gives the same answer for a wrong email and a wrong password, and sets no cookie", async () => {
    const wrongEmail = await attemptAdminSignIn(form({ email: "someone@example.com" }));
    const wrongPassword = await attemptAdminSignIn(form({ password: "not the password" }));
    expect(wrongEmail).toEqual({ ok: false, message: INVALID_CREDENTIALS_MESSAGE });
    expect(wrongPassword).toEqual(wrongEmail);
    expect(cookieJar.size).toBe(0);
    expect(await AdminSession.countDocuments()).toBe(0);
  });

  it("stores failed attempts by keyed hash only, never the raw IP", async () => {
    mockRequestHeaders({ ip: "198.51.100.23" });
    await attemptAdminSignIn(form({ password: "nope nope nope" }));
    const failures = await AdminLoginFailure.find().lean();
    expect(failures).toHaveLength(2);
    expect(JSON.stringify(failures)).not.toContain("198.51.100.23");
  });

  it("blocks an IP after 5 failures in 15 minutes, even with the right password, but not another IP", async () => {
    mockRequestHeaders({ ip: "198.51.100.1" });
    for (let i = 0; i < LOGIN_LIMITS.ip.maxFailures; i++) {
      await expect(attemptAdminSignIn(form({ password: `wrong ${i}` }))).resolves.toEqual({
        ok: false,
        message: INVALID_CREDENTIALS_MESSAGE,
      });
    }
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: false, message: TOO_MANY_ATTEMPTS_MESSAGE });

    mockRequestHeaders({ ip: "198.51.100.2" });
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: true });
  });

  it("frees the IP once its oldest failures are 15 minutes old", async () => {
    mockRequestHeaders({ ip: "198.51.100.3" });
    for (let i = 0; i < 5; i++) await attemptAdminSignIn(form({ password: `wrong ${i}` }));
    await AdminLoginFailure.updateMany({ scope: "ip" }, { $set: { createdAt: new Date(Date.now() - 16 * 60 * 1000) } });
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: true });
  });

  it("locks sign-in for everyone for 30 minutes after 20 failures in an hour, with one lockout alert", async () => {
    for (let i = 0; i < LOGIN_LIMITS.account.maxFailures; i++) {
      mockRequestHeaders({ ip: `192.0.2.${i + 1}` });
      await attemptAdminSignIn(form({ password: `wrong ${i}` }));
    }

    const lock = await AdminLoginLock.findById("account").lean();
    const minutes = (lock!.lockedUntil.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(29);
    expect(minutes).toBeLessThanOrEqual(30);

    mockRequestHeaders({ ip: "192.0.2.200" });
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: false, message: TOO_MANY_ATTEMPTS_MESSAGE });

    const lockouts = alerts("lockout");
    expect(lockouts).toHaveLength(1);
    const [payload] = lockouts[0];
    expect(payload.to).toBe("hello@outboundbd.com");
    expect(payload.subject).toBe("Admin sign-in locked after failed attempts");
    expect(payload.text).toContain("192.0.2.20");

    // Once the lock ends, the right password works again, and the old failures don't re-lock it.
    await AdminLoginFailure.updateMany({}, { $set: { createdAt: new Date(Date.now() - 2 * 60 * 1000) } });
    await AdminLoginLock.updateOne({ _id: "account" }, { $set: { lockedUntil: new Date(Date.now() - 60 * 1000) } });
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: true });
    mockRequestHeaders({ ip: "192.0.2.201" });
    await attemptAdminSignIn(form({ password: "one more wrong" }));
    expect((await AdminLoginLock.findById("account").lean())!.lockedUntil.getTime()).toBeLessThan(Date.now());
  });

  it("sends a new-device alert on the first sign-in from a browser, not on the next one", async () => {
    await attemptAdminSignIn(form());
    await attemptAdminSignIn(form());
    const newDevice = alerts("new-device");
    expect(newDevice).toHaveLength(1);
    const [payload] = newDevice[0];
    expect(payload.subject).toBe("New sign-in to the Outbound BD admin");
    expect(payload.text).toContain("Chrome on Windows");
    expect(payload.text).toContain("203.0.113.10, BD");
    expect(payload.text).not.toMatch(/[–—]/);

    mockRequestHeaders({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile Safari/604.1" });
    await attemptAdminSignIn(form());
    expect(alerts("new-device")).toHaveLength(2);
  });

  it("sends alerts to ADMIN_ALERT_EMAIL when it is set", async () => {
    vi.stubEnv("ADMIN_ALERT_EMAIL", "security@example.com");
    await attemptAdminSignIn(form());
    expect(alerts("new-device")[0][0].to).toBe("security@example.com");
  });

  it("still signs in when the alert email fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    sendMock.mockRejectedValue(new Error("network down"));
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: true });
  });

  it("works whatever the retired ADMIN_AUTH_MODE says", async () => {
    vi.stubEnv("ADMIN_AUTH_MODE", "basic");
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: true });
  });

  it("keys the per-IP failure count with ADMIN_SESSION_SECRET, never the retired rate-limit secret", async () => {
    vi.stubEnv("AGENCY_ADMIN_RATE_LIMIT_SECRET", "retired-rate-limit-secret");
    await attemptAdminSignIn(form({ password: "wrong password here" }));
    const failure = await AdminLoginFailure.findOne({ scope: "ip" }).lean();
    expect(failure?.subjectHash).toBe(hashLoginIp("203.0.113.10", "session-secret-for-tests-0123456789abcdef"));
  });

  it("is unavailable without the sign-in env vars", async () => {
    vi.stubEnv("ADMIN_PASSWORD_HASH", "");
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: false, message: SIGN_IN_UNAVAILABLE_MESSAGE });
    expect(cookieJar.size).toBe(0);
  });

  it("refuses a sign-in posted from another site", async () => {
    mockRequestHeaders({ origin: "https://evil.example.com" });
    await expect(attemptAdminSignIn(form())).resolves.toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
  });
});

describe("sign-in actions", () => {
  it("the sign-in page redirects to a safe next, and never off the admin", async () => {
    await expect(redirectTarget(signInAction(INITIAL, form({ next: "/admin/leads/abc?tab=notes" })))).resolves.toBe(
      "/admin/leads/abc?tab=notes",
    );
    await expect(redirectTarget(signInAction(INITIAL, form({ next: "https://evil.example.com/admin" })))).resolves.toBe(
      "/admin",
    );
  });

  it("the sign-in page shows the error and stays put on a wrong password", async () => {
    await expect(signInAction(INITIAL, form({ password: "wrong password here" }))).resolves.toEqual({
      ok: false,
      message: INVALID_CREDENTIALS_MESSAGE,
    });
  });

  it("the in-place dialog signs in without redirecting", async () => {
    await expect(signInAgainAction(INITIAL, form())).resolves.toEqual({
      ok: true,
      message: "Signed in again. Repeat your last action to save it.",
    });
    expect(cookieJar.has(adminSessionCookieName())).toBe(true);
  });
});
