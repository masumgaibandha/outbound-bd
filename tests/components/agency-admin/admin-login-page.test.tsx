// @vitest-environment jsdom
// Must be the first import: points MONGODB_URI at an isolated in-memory
// instance before the session store is imported.
import { mongod } from "../../helpers/mongodb-memory-server";

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
const cookieJar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  headers: headersMock,
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name: string, value: string) => cookieJar.set(name, value),
  }),
}));

const signInAgainAction = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/login/actions", () => ({
  signInAction: vi.fn(async () => ({ ok: false, message: "" })),
  signInAgainAction,
}));
vi.mock("@/app/admin/(panel)/account/actions", () => ({
  signOutAction: vi.fn(),
  signOutSessionAction: vi.fn(async () => ({ ok: false, message: "" })),
  signOutEverywhereAction: vi.fn(async () => ({ ok: false, message: "" })),
}));

// The real Logo needs Next's image loader for its static PNG imports.
vi.mock("@/components/public/logo", () => ({
  // eslint-disable-next-line @next/next/no-img-element -- test-only stand-in for next/image, never shipped.
  Logo: ({ className }: { className?: string }) => <img alt="Outbound BD" className={className} />,
}));

import AdminAccountPage from "@/app/admin/(panel)/account/page";
import AgencyAdminLayout from "@/app/admin/(panel)/layout";
import AdminLoginPage from "@/app/admin/login/page";
import { SessionExpiredDialog } from "@/components/admin/auth/session-expired";
import { SessionExpiredNotice, SESSION_EXPIRED_EVENT } from "@/components/admin/auth/session-expired-notice";
import { FormMessage } from "@/components/admin/ui/form";
import { getAdminLoginEnv } from "@/lib/agency-admin/env";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";
import { hashPassword } from "@/lib/agency-admin/password";
import { ADMIN_PATH_HEADER } from "@/lib/agency-admin/safe-next";
import { createAdminSession } from "@/lib/agency-admin/session";
import { adminSessionCookieName } from "@/lib/agency-admin/session-cookie";
import { AdminSession } from "@/lib/models/admin-session";
import { connectToDatabase } from "@/lib/mongoose";

let passwordHash = "";

function mockHeaders(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries).map(([key, value]) => [key.toLowerCase(), value]));
  headersMock.mockResolvedValue({ get: (key: string) => map.get(key.toLowerCase()) ?? null });
}

function stubMode(mode: string) {
  vi.stubEnv("ADMIN_AUTH_MODE", mode);
  vi.stubEnv("ADMIN_EMAIL", "masum@example.com");
  vi.stubEnv("ADMIN_PASSWORD_HASH", passwordHash);
  vi.stubEnv("ADMIN_SESSION_SECRET", "session-secret-for-tests-0123456789abcdef");
  vi.stubEnv("AGENCY_ADMIN_USER", "agency-admin");
  vi.stubEnv("AGENCY_ADMIN_PASSWORD", "correct-horse-battery-staple");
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

const page = (params: Record<string, string> = {}) => AdminLoginPage({ searchParams: Promise.resolve(params) });

beforeAll(async () => {
  await connectToDatabase();
  passwordHash = await hashPassword("correct horse battery staple", { N: 1024, r: 8, p: 1 });
});

beforeEach(async () => {
  await AdminSession.deleteMany({});
  cookieJar.clear();
  vi.unstubAllEnvs();
  mockHeaders();
});

afterEach(() => {
  vi.unstubAllEnvs();
  headersMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("/admin/login", () => {
  it("shows the branded sign-in form, with the browser sign-in link in both mode", async () => {
    stubMode("both");
    render(await page({ next: "/admin/leads" }));

    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByAltText("Outbound BD")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Keep me signed in")).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveClass("bg-action");
    expect(document.querySelector('input[name="next"]')).toHaveValue("/admin/leads");
    expect(screen.getByRole("link", { name: "Use browser sign-in" })).toHaveAttribute(
      "href",
      "/admin/browser-sign-in?next=%2Fadmin%2Fleads",
    );
    expect(document.body.textContent).not.toMatch(/[–—]/);
  });

  it("has no browser sign-in link in session mode, and drops an unsafe next", async () => {
    stubMode("session");
    render(await page({ next: "https://evil.example.com" }));
    expect(screen.queryByRole("link", { name: "Use browser sign-in" })).not.toBeInTheDocument();
    expect(document.querySelector('input[name="next"]')).toHaveValue("/admin");
  });

  it("confirms a sign-out", async () => {
    stubMode("session");
    render(await page({ signedOut: "1" }));
    expect(screen.getByRole("status")).toHaveTextContent("You're signed out.");
  });

  it("says sign-in is unavailable, without naming anything, when the env vars are missing", async () => {
    stubMode("session");
    vi.stubEnv("ADMIN_PASSWORD_HASH", "");
    render(await page());
    expect(screen.getByRole("alert")).toHaveTextContent("Sign-in is not available right now.");
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain("ADMIN_");
  });

  it("shows only the old notice in basic mode", async () => {
    stubMode("");
    render(await page());
    expect(screen.getByRole("heading", { name: "Not authorized" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  });

  it("sends a signed-in admin straight on to next", async () => {
    stubMode("session");
    const session = await createAdminSession(getAdminLoginEnv()!, { persistent: false, userAgent: "UA", country: null });
    cookieJar.set(adminSessionCookieName(), session.cookieValue);
    await expect(redirectTarget(page({ next: "/admin/payments" }))).resolves.toBe("/admin/payments");
  });
});

describe("admin layout with the sign-in page on", () => {
  it("redirects a signed-out request to the sign-in page", async () => {
    stubMode("session");
    mockHeaders({ [ADMIN_PATH_HEADER]: "/admin/clients" });
    await expect(redirectTarget(AgencyAdminLayout({ children: <div>Secret</div> }))).resolves.toBe(
      "/admin/login?next=%2Fadmin%2Fclients",
    );
  });

  it("shows Masum, Account and Sign out for a session", async () => {
    stubMode("session");
    const session = await createAdminSession(getAdminLoginEnv()!, { persistent: false, userAgent: "UA", country: null });
    cookieJar.set(adminSessionCookieName(), session.cookieValue);
    render(await AgencyAdminLayout({ children: <div>Secret</div> }));

    expect(screen.getByText("Secret")).toBeInTheDocument();
    expect(screen.getAllByText("Masum").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Account" })[0]).toHaveAttribute("href", "/admin/account");
    expect(screen.getAllByRole("button", { name: "Sign out" }).length).toBeGreaterThan(0);
  });

  it("has no Account link and no Sign out in basic mode", async () => {
    stubMode("");
    mockHeaders({ authorization: `Basic ${Buffer.from("agency-admin:correct-horse-battery-staple").toString("base64")}` });
    render(await AgencyAdminLayout({ children: <div>Secret</div> }));
    expect(screen.queryByRole("link", { name: "Account" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });
});

describe("/admin/account", () => {
  it("lists the signed-in browsers, marks this one, and offers sign out per browser and everywhere", async () => {
    stubMode("session");
    const env = getAdminLoginEnv()!;
    const own = await createAdminSession(env, {
      persistent: false,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36",
      country: "BD",
    });
    await createAdminSession(env, {
      persistent: true,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile Safari/604.1",
      country: null,
    });
    cookieJar.set(adminSessionCookieName(), own.cookieValue);

    render(await AdminAccountPage());
    const rows = screen.getAllByTestId("admin-session");
    expect(rows).toHaveLength(2);
    expect(screen.getAllByText("This browser")).toHaveLength(1);
    expect(screen.getByText("Chrome on Windows")).toBeInTheDocument();
    expect(screen.getByText("Safari on iPhone")).toBeInTheDocument();
    expect(screen.getByText("Kept signed in")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Sign out" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Sign out everywhere" })).toBeInTheDocument();
  });

  it("explains itself in basic mode", async () => {
    stubMode("");
    mockHeaders({ authorization: `Basic ${Buffer.from("agency-admin:correct-horse-battery-staple").toString("base64")}` });
    render(await AdminAccountPage());
    expect(screen.getByText("Sessions and sign-out are available once the sign-in page is on.")).toBeInTheDocument();
  });
});

describe("session ended mid-task", () => {
  it("FormMessage shows the notice with a Sign in again button, and asks for the dialog", () => {
    const opened = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, opened);
    render(<FormMessage ok={false} message={SESSION_EXPIRED_MESSAGE} />);

    expect(screen.getByRole("status")).toHaveTextContent(SESSION_EXPIRED_MESSAGE);
    expect(opened).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Sign in again" }));
    expect(opened).toHaveBeenCalledTimes(2);
    window.removeEventListener(SESSION_EXPIRED_EVENT, opened);
  });

  it("other messages render as before", () => {
    render(<FormMessage ok={false} message="Something else." />);
    expect(screen.getByRole("status")).toHaveTextContent("Something else.");
    expect(screen.queryByRole("button", { name: "Sign in again" })).not.toBeInTheDocument();
  });

  it("the dialog signs in again in place, keeping what was typed on the page", async () => {
    signInAgainAction.mockResolvedValue({ ok: true, message: "Signed in again. Repeat your last action to save it." });
    render(
      <>
        <SessionExpiredDialog />
        <label>
          Note
          <textarea defaultValue="" />
        </label>
        <SessionExpiredNotice />
      </>,
    );
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "Half-written note" } });

    const dialog = await screen.findByRole("dialog", { name: "Sign in again" });
    expect(dialog).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "masum@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct horse battery staple" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    });

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(signInAgainAction).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Signed in again. Repeat your last action to save it.")).toBeInTheDocument();
    expect(screen.getByLabelText("Note")).toHaveValue("Half-written note");
  });

  it("the dialog can be dismissed and shows sign-in errors", async () => {
    signInAgainAction.mockResolvedValue({ ok: false, message: "Email or password is incorrect." });
    render(<SessionExpiredDialog />);
    act(() => {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
