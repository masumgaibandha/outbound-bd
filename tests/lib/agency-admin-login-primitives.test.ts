import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { decodeBasicAuth, verifyBasicAuth } from "@/lib/agency-admin/basic-auth";
import {
  hashPassword,
  parsePasswordHash,
  passwordFingerprint,
  SCRYPT_DEFAULTS,
  verifyPassword,
} from "@/lib/agency-admin/password";
import { adminLoginUrl, safeAdminNext } from "@/lib/agency-admin/safe-next";
import { signSessionCookie, verifySessionCookie } from "@/lib/agency-admin/session-cookie";
import { describeUserAgent } from "@/lib/agency-admin/user-agent";

const FAST = { N: 1024, r: 8, p: 1 };
const SECRET = "a-test-session-secret-that-is-long-enough-123";
const SESSION_ID = "A".repeat(43);

describe("admin password hashing", () => {
  it("uses the colon format with the default scrypt cost, and verifies only the right password", async () => {
    const stored = await hashPassword("correct horse battery staple");
    expect(stored).toMatch(/^scrypt:131072:8:1:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/);
    expect(stored).not.toContain("$");
    expect(parsePasswordHash(stored)).toMatchObject(SCRYPT_DEFAULTS);
    expect(await verifyPassword("correct horse battery staple", stored)).toBe(true);
    expect(await verifyPassword("correct horse battery stapl", stored)).toBe(false);
  });

  it("salts every hash", async () => {
    const [first, second] = await Promise.all([hashPassword("same password", FAST), hashPassword("same password", FAST)]);
    expect(first).not.toBe(second);
  });

  it("rejects malformed or dangerous stored values", async () => {
    const good = await hashPassword("whatever-password", FAST);
    const [, , r, p, salt, hash] = good.split(":");
    for (const bad of [
      "",
      "plain-text-password",
      good.replaceAll(":", "$"),
      `bcrypt:1024:${r}:${p}:${salt}:${hash}`,
      `scrypt:1000:${r}:${p}:${salt}:${hash}`,
      `scrypt:536870912:${r}:${p}:${salt}:${hash}`,
      `scrypt:1024:${r}:${p}:short:${hash}`,
      `scrypt:1024:${r}:${p}:${salt}:${hash}:extra`,
    ]) {
      expect(parsePasswordHash(bad)).toBeNull();
      expect(await verifyPassword("whatever-password", bad)).toBe(false);
    }
  });

  it("refuses passwords over 256 characters without matching", async () => {
    const long = "x".repeat(257);
    const stored = await hashPassword(long, FAST);
    expect(await verifyPassword(long, stored)).toBe(false);
  });

  it("gives a different fingerprint for a different hash or secret", async () => {
    const one = await hashPassword("password number one", FAST);
    const two = await hashPassword("password number two", FAST);
    expect(passwordFingerprint(one, SECRET)).toBe(passwordFingerprint(one, SECRET));
    expect(passwordFingerprint(one, SECRET)).not.toBe(passwordFingerprint(two, SECRET));
    expect(passwordFingerprint(one, SECRET)).not.toBe(passwordFingerprint(one, `${SECRET}-other`));
  });
});

describe("session cookie signing", () => {
  const future = Date.now() + 60_000;

  it("verifies its own signed value", () => {
    const value = signSessionCookie(SESSION_ID, future, SECRET);
    expect(verifySessionCookie(value, SECRET)).toEqual({ id: SESSION_ID, expiresAtMs: future });
  });

  it("rejects a tampered id, expiry or signature, another secret, and junk", () => {
    const value = signSessionCookie(SESSION_ID, future, SECRET);
    const [id, expiry, signature] = value.split(".");
    expect(verifySessionCookie(`${"B".repeat(43)}.${expiry}.${signature}`, SECRET)).toBeNull();
    expect(verifySessionCookie(`${id}.${future + 1000}.${signature}`, SECRET)).toBeNull();
    expect(verifySessionCookie(`${id}.${expiry}.${signature.slice(0, -2)}xx`, SECRET)).toBeNull();
    expect(verifySessionCookie(value, `${SECRET}-other`)).toBeNull();
    for (const junk of [undefined, null, "", "abc", "a.b.c", `${value}.extra`]) {
      expect(verifySessionCookie(junk, SECRET)).toBeNull();
    }
  });

  it("rejects a cookie past its absolute expiry", () => {
    const value = signSessionCookie(SESSION_ID, Date.now() - 1, SECRET);
    expect(verifySessionCookie(value, SECRET)).toBeNull();
  });
});

describe("safeAdminNext", () => {
  it.each([
    ["/admin/leads/abc123", "/admin/leads/abc123"],
    ["/admin/leads?status=NEW&page=2", "/admin/leads?status=NEW&page=2"],
    ["/admin/leads/board?_rsc=xyz", "/admin/leads/board"],
    ["/admin", "/admin"],
  ])("keeps the admin path %s", (raw, expected) => {
    expect(safeAdminNext(raw)).toBe(expected);
  });

  it.each([
    null,
    "",
    "https://evil.example.com/admin",
    "//evil.example.com/admin",
    "/\\evil.example.com",
    "/administrator",
    "/blog",
    "admin/leads",
    "/admin/login",
    "/admin/login?next=/admin",
    "/admin/browser-sign-in",
    "javascript:alert(1)",
  ])("falls back to /admin for %s", (raw) => {
    expect(safeAdminNext(raw)).toBe("/admin");
  });

  it("builds the login URL with next only when it isn't the dashboard", () => {
    expect(adminLoginUrl("/admin")).toBe("/admin/login");
    expect(adminLoginUrl("https://evil.example.com")).toBe("/admin/login");
    expect(adminLoginUrl("/admin/leads?status=NEW")).toBe("/admin/login?next=%2Fadmin%2Fleads%3Fstatus%3DNEW");
  });
});

describe("Basic Auth helper", () => {
  const header = (value: string) => `Basic ${Buffer.from(value).toString("base64")}`;

  it("returns the user only when both fields match", () => {
    const expected = { username: "agency-admin", password: "pass:with:colons" };
    expect(verifyBasicAuth(header("agency-admin:pass:with:colons"), expected)).toBe("agency-admin");
    expect(verifyBasicAuth(header("agency-admin:wrong"), expected)).toBeNull();
    expect(verifyBasicAuth(header("agency-admin:pass:with:colons"), null)).toBeNull();
    expect(verifyBasicAuth("Bearer token", expected)).toBeNull();
    expect(decodeBasicAuth(header("no-separator"))).toBeNull();
  });
});

describe("describeUserAgent", () => {
  it.each([
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Chrome on Windows"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "Safari on iPhone"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Gecko/20100101 Firefox/133.0", "Firefox on macOS"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0", "Edge on Windows"],
    ["", "Unknown device"],
  ])("%s", (userAgent, expected) => {
    expect(describeUserAgent(userAgent)).toBe(expected);
  });
});

describe("npm run admin:hash-password", () => {
  it("prints only a verifiable hash on stdout, prompts on stderr, and refuses short passwords", async () => {
    const script = path.resolve(__dirname, "../../scripts/hash-admin-password.ts");
    const run = (input: string) =>
      spawnSync(
        process.execPath,
        ["--disable-warning=ExperimentalWarning", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", script],
        { input, encoding: "utf8" },
      );

    const ok = run("correct horse battery staple\n");
    expect(ok.status).toBe(0);
    const stdout = ok.stdout.trim();
    expect(stdout.split("\n")).toHaveLength(1);
    expect(stdout).not.toContain("correct horse");
    expect(ok.stderr).toContain("Admin password:");
    expect(ok.stderr).not.toContain("correct horse");
    expect(await verifyPassword("correct horse battery staple", stdout)).toBe(true);

    const short = run("too-short\n");
    expect(short.status).toBe(1);
    expect(short.stdout).toBe("");
    expect(short.stderr).toContain("at least 12 characters");
  }, 30_000);
});
