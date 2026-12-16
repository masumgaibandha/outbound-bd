// @vitest-environment jsdom
// Must be the first import — sets MONGODB_URI to an isolated in-memory
// instance before layout.tsx -> admin-auth.ts -> mongoose.ts are imported.
import { mongod } from "../../helpers/mongodb-memory-server";

import { fireEvent, render, screen, within } from "@testing-library/react";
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

  it("renders the grouped nav, the footer and the children for a signed-in admin", async () => {
    mockAdminRequestHeaders(headersMock);
    const element = await AgencyAdminLayout({ children: <div>Secret leads content</div> });
    render(element);

    expect(screen.getByText("Secret leads content")).toBeInTheDocument();
    const sidebar = within(screen.getByTestId("admin-sidebar"));
    const nav = within(sidebar.getByRole("navigation", { name: "Admin" }));
    expect(nav.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Today", "/admin"],
      ["Leads", "/admin/leads"],
      ["Follow-ups", "/admin/follow-ups"],
      ["Inbox orders", "/admin/inbox-orders"],
      ["Clients", "/admin/clients"],
      ["Payments", "/admin/payments"],
      ["Free tools", "/admin/free-tools"],
      ["Content", "/admin/content"],
      ["Blog", "/admin/blog"],
      ["Reports", "/admin/reports"],
    ]);
    for (const group of ["Pipeline", "Orders", "Revenue", "Growth"]) expect(sidebar.getByText(group)).toBeInTheDocument();
    // Board and Import are reached from the Leads page, not the nav.
    expect(nav.queryByRole("link", { name: "Board" })).not.toBeInTheDocument();
    expect(nav.queryByRole("link", { name: "Import" })).not.toBeInTheDocument();

    expect(sidebar.getByRole("link", { name: "Account" })).toHaveAttribute("href", "/admin/account");
    expect(sidebar.getByRole("link", { name: "View site" })).toHaveAttribute("href", "/");
    const signOut = sidebar.getByRole("button", { name: "Sign out" });
    expect(signOut.closest("form")).not.toBeNull();
    expect(screen.getAllByText("Masum").length).toBeGreaterThan(0);
  });

  it("has a top bar with global search and a + New menu of create pages", async () => {
    mockAdminRequestHeaders(headersMock);
    render(await AgencyAdminLayout({ children: <div>Page</div> }));

    expect(document.querySelector("[data-admin-shell]")).not.toBeNull();
    const search = screen.getByRole("button", { name: "Search" });
    expect(search).toHaveAttribute("aria-keyshortcuts", "Control+K Meta+K");
    expect(search).toHaveAttribute("aria-haspopup", "dialog");
    const newButton = screen.getByRole("button", { name: "New" });
    expect(newButton).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(newButton);
    expect(newButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "New lead" })).toHaveAttribute("href", "/admin/leads/new");
    expect(screen.getByRole("link", { name: "New client" })).toHaveAttribute("href", "/admin/clients/new");
    expect(screen.getByRole("link", { name: "New payment" })).toHaveAttribute("href", "/admin/payments/new");
    expect(screen.getByRole("link", { name: "New post" })).toHaveAttribute("href", "/admin/blog/new");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("link", { name: "New lead" })).not.toBeInTheDocument();
  });

  it("has a mobile tab bar: Today, Leads, Orders, Clients and More, which opens the whole nav", async () => {
    mockAdminRequestHeaders(headersMock);
    render(await AgencyAdminLayout({ children: <div>Page</div> }));

    const tabs = within(screen.getByRole("navigation", { name: "Admin tabs" }));
    expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual(["Today", "Leads", "Orders", "Clients"]);
    fireEvent.click(tabs.getByRole("button", { name: "More" }));
    const sheet = within(screen.getByRole("dialog", { name: "Admin menu" }));
    expect(sheet.getByRole("link", { name: "Reports" })).toHaveAttribute("href", "/admin/reports");
    expect(sheet.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("runs the paper sidebar the full page height with its contents pinned to the viewport", async () => {
    mockAdminRequestHeaders(headersMock);
    render(await AgencyAdminLayout({ children: <div>Page</div> }));
    const sidebar = screen.getByTestId("admin-sidebar");
    // The column itself stretches with the grid row (no fixed height), so its rule runs past one screen.
    expect(sidebar.className).toContain("bg-canvas-alt");
    expect(sidebar.className).toContain("border-hairline");
    expect(sidebar.className).not.toMatch(/bg-ink|h-screen|sticky/);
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
