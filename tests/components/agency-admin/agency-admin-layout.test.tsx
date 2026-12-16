// @vitest-environment jsdom
// Must be the first import — sets MONGODB_URI to an isolated in-memory
// instance before layout.tsx -> admin-auth.ts -> mongoose.ts are imported.
import { mongod } from "../../helpers/mongodb-memory-server";

import { render, screen } from "@testing-library/react";
import mongoose from "mongoose";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` in mockAdminRequestHeaders() decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);

// The real Logo needs Next's image loader for its static PNG imports — same
// stand-in as tests/components/site-header-logo.test.tsx.
vi.mock("@/components/public/logo", () => ({
  // eslint-disable-next-line @next/next/no-img-element -- test-only stand-in for next/image, never shipped.
  Logo: ({ className }: { className?: string }) => <img alt="Outbound BD" className={className} />,
}));

import AgencyAdminLayout from "@/app/admin/(panel)/layout";
import { mockAdminRequestHeaders } from "../../helpers/agency-admin-request";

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

describe("AgencyAdminLayout", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    headersMock.mockReset();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it("redirects a signed-out request to the sign-in page and never renders children", async () => {
    mockAdminRequestHeaders(headersMock, { signedIn: false });
    await expect(redirectTarget(AgencyAdminLayout({ children: <div>Secret leads content</div> }))).resolves.toBe(
      "/admin/login",
    );
  });

  it("renders the nav and children for a signed-in admin", async () => {
    mockAdminRequestHeaders(headersMock);
    const element = await AgencyAdminLayout({ children: <div>Secret leads content</div> });
    render(element);

    expect(screen.getByText("Secret leads content")).toBeInTheDocument();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Leads")).toBeInTheDocument();
    expect(screen.getAllByText("Masum").length).toBeGreaterThan(0);
  });

  it("runs the ink sidebar the full page height with its contents pinned to the viewport", async () => {
    mockAdminRequestHeaders(headersMock);
    render(await AgencyAdminLayout({ children: <div>Page</div> }));
    const sidebar = screen.getByTestId("admin-sidebar");
    // The column itself stretches with the grid row (no fixed height), so the ink runs past one screen.
    expect(sidebar.className).toContain("bg-ink");
    expect(sidebar.className).not.toMatch(/h-screen|sticky/);
    const pinned = sidebar.firstElementChild as HTMLElement;
    expect(pinned.className).toContain("sticky");
    expect(pinned.className).toContain("top-0");
    expect(pinned.className).toContain("h-screen");
  });

  it("renders no script tag referencing the Meta Pixel or Facebook", async () => {
    mockAdminRequestHeaders(headersMock);
    const element = await AgencyAdminLayout({ children: <div>content</div> });
    const { container } = render(element);

    expect(container.innerHTML).not.toContain("connect.facebook.net");
    expect(container.innerHTML).not.toContain("fbq(");
  });
});
