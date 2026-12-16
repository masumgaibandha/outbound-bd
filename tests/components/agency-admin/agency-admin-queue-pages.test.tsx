// @vitest-environment jsdom
// Must be the first import: it sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts / the repositories are imported.
import { mongod } from "../../helpers/mongodb-memory-server";

import { render, screen, within } from "@testing-library/react";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Every admin page checks the session first (requireAdminPage); that check has its own tests.
vi.mock("@/lib/agency-admin/page-guard", () => ({
  requireAdminPage: async () => ({ actor: "Masum", sessionId: "64b000000000000000000001" }),
}));
// The payment form's Server Action isn't called here.
vi.mock("@/app/admin/(panel)/payments/actions", () => ({ createPaymentAction: vi.fn() }));

import AdminFollowUpsPage from "@/app/admin/(panel)/follow-ups/page";
import AdminFreeToolsPage from "@/app/admin/(panel)/free-tools/page";
import AdminInboxOrdersPage from "@/app/admin/(panel)/inbox-orders/page";
import NewPaymentPage from "@/app/admin/(panel)/payments/new/page";
import AdminClientsPage from "@/app/admin/(panel)/clients/page";
import { Client } from "@/lib/models/client";
import { Inquiry } from "@/lib/models/inquiry";
import { connectToDatabase } from "@/lib/mongoose";

const DAY_MS = 24 * 60 * 60 * 1000;
let counter = 0;

async function createLead(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return Inquiry.create({
    source: "contact",
    name: `Lead ${counter}`,
    email: `lead${counter}@example.com`,
    privacyConsent: true,
    status: "CONTACTED",
    ...overrides,
  });
}

async function createClient(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return Client.create({
    name: "Alex",
    company: `Acme ${counter}`,
    email: `alex${counter}@acme.com`,
    website: "https://acme.com",
    plan: "LAUNCH",
    monthlyAmountCents: 49_900,
    currency: "USD",
    billingDayOfMonth: 1,
    startDate: new Date("2026-09-01"),
    status: "ACTIVE",
    ...overrides,
  });
}

function tableNames(): string[] {
  const table = screen.queryByRole("table");
  if (!table) return [];
  return within(table)
    .queryAllByRole("link")
    .map((link) => link.textContent ?? "");
}

beforeAll(async () => {
  await connectToDatabase();
});

afterEach(async () => {
  await Promise.all([Inquiry.deleteMany({}), Client.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("/admin/follow-ups", () => {
  it("lists open leads due today or earlier by default, never closed ones, with counts on every view", async () => {
    const now = Date.now();
    await createLead({ name: "Overdue Olga", nextFollowUpAt: new Date(now - 3 * DAY_MS) });
    await createLead({ name: "Later Larry", nextFollowUpAt: new Date(now + 3 * DAY_MS) });
    await createLead({ name: "Won Wendy", status: "WON", nextFollowUpAt: new Date(now - 3 * DAY_MS) });
    await createLead({ name: "Fresh Fran", status: "NEW", createdAt: new Date(now - 2 * DAY_MS) });

    render(await AdminFollowUpsPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("heading", { level: 1, name: "Follow-ups" })).toBeInTheDocument();
    expect(tableNames()).toEqual(["Overdue Olga"]);
    const views = within(screen.getByRole("navigation", { name: "Follow-up views" }));
    expect(views.getByRole("link", { name: /Due today or earlier/ })).toHaveAttribute("aria-current", "page");
    expect(views.getByRole("link", { name: /Overdue/ })).toHaveTextContent("1");
    expect(views.getByRole("link", { name: /Next 7 days/ })).toHaveTextContent("2");
    expect(views.getByRole("link", { name: /New, no contact after 24 hours/ })).toHaveAttribute(
      "href",
      "/admin/follow-ups?view=uncontacted",
    );
  });

  it("shows new leads nobody has contacted after 24 hours", async () => {
    const now = Date.now();
    await createLead({ name: "Fresh Fran", status: "NEW", createdAt: new Date(now - 2 * DAY_MS) });
    await createLead({ name: "Brand New Ben", status: "NEW", createdAt: new Date(now - 60 * 60 * 1000) });

    render(await AdminFollowUpsPage({ searchParams: Promise.resolve({ view: "uncontacted" }) }));
    expect(tableNames()).toEqual(["Fresh Fran"]);
  });

  it("has a clean empty state", async () => {
    render(await AdminFollowUpsPage({ searchParams: Promise.resolve({ view: "overdue" }) }));
    expect(screen.getByText("No follow-up is overdue.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open leads" })).toHaveAttribute("href", "/admin/leads");
  });
});

describe("/admin/inbox-orders", () => {
  it("lists orders waiting for an invoice by default, and invoiced or paid ones on their own views", async () => {
    await createLead({ name: "Waiting Wes", tags: ["mailbox-order"], status: "NEW" });
    await createLead({ name: "Invoiced Ida", tags: ["mailbox-order"], status: "PROPOSAL_SENT" });
    await createLead({ name: "Paid Pat", tags: ["mailbox-order"], status: "WON" });
    await createLead({ name: "Not An Order", status: "NEW" });

    render(await AdminInboxOrdersPage({ searchParams: Promise.resolve({}) }));
    expect(tableNames()).toEqual(["Waiting Wes"]);
    const views = within(screen.getByRole("navigation", { name: "Order views" }));
    expect(views.getByRole("link", { name: /All orders/ })).toHaveTextContent("3");
  });

  it("shows the invoiced view", async () => {
    await createLead({ name: "Invoiced Ida", tags: ["mailbox-order"], status: "PROPOSAL_SENT" });
    render(await AdminInboxOrdersPage({ searchParams: Promise.resolve({ view: "invoiced" }) }));
    expect(tableNames()).toEqual(["Invoiced Ida"]);
  });

  it("has a clean empty state", async () => {
    render(await AdminInboxOrdersPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("No order is waiting for an invoice.")).toBeInTheDocument();
  });
});

describe("/admin/free-tools", () => {
  it("lists leads from the tools: made by a tool, from the checker popup, or a lead that asked for a report", async () => {
    await createLead({ name: "Tool Tia", source: "free-tool", channel: "free-tool", tool: "deliverability-checker" });
    await createLead({ name: "Popup Paul", source: "checker-popup" });
    await createLead({ name: "Asked Later Al", channel: "linkedin", tool: "deliverability-checker" });
    await createLead({ name: "Plain Pete" });

    render(await AdminFreeToolsPage({ searchParams: Promise.resolve({}) }));
    expect(tableNames().sort()).toEqual(["Asked Later Al", "Popup Paul", "Tool Tia"]);
  });

  it("has a clean empty state", async () => {
    render(await AdminFreeToolsPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("No leads from the free tools yet.")).toBeInTheDocument();
  });
});

describe("/admin/payments/new", () => {
  it("asks for a client first when there are none", async () => {
    render(await NewPaymentPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Add a client before recording a payment.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add client" })).toHaveAttribute("href", "/admin/clients/new");
  });

  it("picks a client, then shows the payment form for that client", async () => {
    const client = await createClient({ company: "Acme Inc" });
    render(await NewPaymentPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByLabelText("Paid by")).toHaveValue("");
    expect(screen.queryByLabelText("Amount (USD)")).not.toBeInTheDocument();

    document.body.innerHTML = "";
    render(await NewPaymentPage({ searchParams: Promise.resolve({ client: String(client._id) }) }));
    expect(screen.getByText("Payment from Acme Inc")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount (USD)")).toBeInTheDocument();
  });
});

describe("/admin/clients?billing=week", () => {
  it("lists only active clients billed in the next 7 days", async () => {
    const todayDhaka = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", day: "numeric" }).format(new Date());
    const soonDay = Math.min(Number(todayDhaka), 28);
    // 10 days on from today can't be inside the 7-day window.
    const laterDay = ((Number(todayDhaka) + 9) % 28) + 1;
    await createClient({ company: "Soon Co", billingDayOfMonth: soonDay });
    await createClient({ company: "Paused Soon Co", billingDayOfMonth: soonDay, status: "PAUSED" });
    await createClient({ company: "Later Co", billingDayOfMonth: laterDay });

    render(await AdminClientsPage({ searchParams: Promise.resolve({ billing: "week" }) }));
    const body = document.body.textContent ?? "";
    if (Number(todayDhaka) <= 28) expect(body).toContain("Soon Co");
    expect(body).not.toContain("Paused Soon Co");
    expect(body).not.toContain("Later Co");
    expect(screen.getByRole("link", { name: "Billing in the next 7 days" })).toHaveAttribute("aria-current", "page");
  });
});
