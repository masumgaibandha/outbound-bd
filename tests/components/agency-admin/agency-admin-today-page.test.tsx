// @vitest-environment jsdom
// Must be the first import: it sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts / the repositories are imported.
import { mongod } from "../../helpers/mongodb-memory-server";

import { render, screen } from "@testing-library/react";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Every admin page checks the session first (requireAdminPage); that check has its own tests.
vi.mock("@/lib/agency-admin/page-guard", () => ({
  requireAdminPage: async () => ({ actor: "Masum", sessionId: "64b000000000000000000001" }),
}));

import AdminTodayPage from "@/app/admin/(panel)/page";
import { Client } from "@/lib/models/client";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { Payment } from "@/lib/models/payment";
import { ToolDailyCount } from "@/lib/models/tool-daily-count";
import { connectToDatabase } from "@/lib/mongoose";

// 10:00 on Thursday, September 10, 2026 in Dhaka.
const NOW = new Date("2026-09-10T04:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY_MS);
let counter = 0;

async function createLead(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return Inquiry.create({
    source: "contact",
    channel: "website-form",
    name: `Lead ${counter}`,
    email: `lead${counter}@example.com`,
    privacyConsent: true,
    status: "CONTACTED",
    createdAt: ago(30),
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
    billingDayOfMonth: 25,
    startDate: new Date("2026-06-01"),
    status: "ACTIVE",
    ...overrides,
  });
}

async function statusChange(leadId: unknown, toStatus: string, at: Date) {
  await LeadActivity.create({ leadId, type: "status", actor: "Masum", toStatus, createdAt: at });
}

async function renderToday() {
  render(await AdminTodayPage());
}

const value = (testId: string) => screen.getByTestId(testId).textContent;

beforeAll(async () => {
  await connectToDatabase();
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all([
    Inquiry.deleteMany({}),
    Client.deleteMany({}),
    Payment.deleteMany({}),
    LeadActivity.deleteMany({}),
    ToolDailyCount.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("/admin (Today)", () => {
  it("greets Masum by Dhaka time under today's date", async () => {
    await renderToday();
    expect(screen.getByRole("heading", { level: 1, name: "Good morning, Masum" })).toBeInTheDocument();
    expect(screen.getByText("Thursday, September 10, 2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reports" })).toHaveAttribute("href", "/admin/reports");
  });

  it("shows real zeros and a clean empty state in every block when there is no data", async () => {
    await renderToday();

    for (const id of ["needs-overdue", "needs-uncontacted", "needs-orders", "needs-payments", "pulse-new-leads", "pulse-calls"]) {
      expect(value(id)).toBe("0");
    }
    expect(screen.getByText("All clear")).toBeInTheDocument();
    expect(value("pulse-mrr")).toBe("$0.00");
    expect(value("pulse-collected")).toBe("$0.00");
    expect(value("pulse-win-rate")).toBe("None");
    expect(screen.getByText("No leads yet.")).toBeInTheDocument();
    expect(screen.getByText("No new leads in the last 7 days.")).toBeInTheDocument();
    expect(screen.getByText("No payments collected in the last 6 months.")).toBeInTheDocument();
    expect(screen.getByText("No checks in the last 7 days.")).toBeInTheDocument();
    expect(value("tools-checks")).toBe("0");
    expect(value("tools-reports")).toBe("0");
    expect(value("tools-leads")).toBe("0");
    expect(screen.queryByText(/Show as table/)).not.toBeInTheDocument();
  });

  it("counts what needs you today and links each figure to its list", async () => {
    await createLead({ nextFollowUpAt: ago(2) });
    await createLead({ status: "WON", nextFollowUpAt: ago(2) });
    await createLead({ status: "NEW", createdAt: ago(2) });
    await createLead({ status: "NEW", createdAt: new Date(NOW.getTime() - 60 * 60 * 1000) });
    await createLead({ status: "NEW", tags: ["mailbox-order"], createdAt: new Date(NOW.getTime() - 60 * 60 * 1000) });
    await createLead({ status: "PROPOSAL_SENT", tags: ["mailbox-order"] });
    // Billing on the 12th is 2 Dhaka days away; the 25th is not this week, and a paused client never counts.
    await createClient({ billingDayOfMonth: 12, monthlyAmountCents: 120_000 });
    await createClient({ billingDayOfMonth: 25 });
    await createClient({ billingDayOfMonth: 12, status: "PAUSED" });

    await renderToday();

    expect(value("needs-overdue")).toBe("1");
    expect(value("needs-uncontacted")).toBe("1");
    expect(value("needs-orders")).toBe("1");
    expect(value("needs-payments")).toBe("1");
    expect(screen.getByText("$1,200.00 from active clients in the next 7 days")).toBeInTheDocument();
    expect(screen.queryByText("All clear")).not.toBeInTheDocument();
    expect(screen.getByTestId("needs-overdue").closest("a")).toHaveAttribute("href", "/admin/follow-ups?view=overdue");
    expect(screen.getByTestId("needs-uncontacted").closest("a")).toHaveAttribute("href", "/admin/follow-ups?view=uncontacted");
    expect(screen.getByTestId("needs-orders").closest("a")).toHaveAttribute("href", "/admin/inbox-orders");
    expect(screen.getByTestId("needs-payments").closest("a")).toHaveAttribute("href", "/admin/clients?billing=week");
  });

  it("reads the pulse from real records: MRR, collected vs due, leads week on week, calls booked and the 90-day win rate", async () => {
    const client = await createClient({ monthlyAmountCents: 100_000 });
    await Payment.create({
      clientId: client._id,
      amountCents: 40_000,
      currency: "USD",
      paidAt: ago(3),
      method: "WISE",
      type: "MONTHLY",
    });
    // 3 new leads in the last 7 days, 1 in the 7 before.
    await createLead({ createdAt: ago(1) });
    await createLead({ createdAt: ago(2) });
    const booked = await createLead({ createdAt: ago(3) });
    await createLead({ createdAt: ago(10) });
    await statusChange(booked._id, "CALL_BOOKED", ago(1));
    await statusChange(booked._id, "CALL_BOOKED", ago(0.5)); // the same lead counts once
    // Closed in the last 90 days: 3 won, 1 lost, 1 reopened since (left out), 1 won too long ago (left out).
    for (let i = 0; i < 3; i += 1) {
      const won = await createLead({ status: "WON" });
      await statusChange(won._id, "WON", ago(20));
    }
    const lost = await createLead({ status: "LOST" });
    await statusChange(lost._id, "LOST", ago(40));
    const reopened = await createLead({ status: "CONTACTED" });
    await statusChange(reopened._id, "LOST", ago(30));
    const old = await createLead({ status: "WON" });
    await statusChange(old._id, "WON", ago(120));

    await renderToday();

    expect(value("pulse-mrr")).toBe("$1,000.00");
    expect(value("pulse-collected")).toBe("$400.00");
    expect(screen.getByText("of $1,000.00 due in monthly fees")).toBeInTheDocument();
    expect(value("pulse-new-leads")).toBe("3");
    expect(screen.getByText("Up 2 on the 7 days before (1)")).toBeInTheDocument();
    expect(value("pulse-calls")).toBe("1");
    expect(value("pulse-win-rate")).toBe("75%");
    expect(screen.getByText("3 won, 1 lost")).toBeInTheDocument();
  });

  it("charts the pipeline, the week's leads by channel and collected revenue", async () => {
    await createLead({ status: "NEW", channel: "linkedin", createdAt: ago(1) });
    await createLead({ status: "NEW", channel: "linkedin", createdAt: ago(0.1) });
    await createLead({ status: "REPLIED", channel: "cold-email", createdAt: ago(2) });
    const client = await createClient();
    await Payment.create({ clientId: client._id, amountCents: 150_000, currency: "USD", paidAt: ago(3), method: "WISE", type: "SETUP" });

    await renderToday();

    const stages = screen.getByRole("list", { name: "Leads by stage" });
    expect(stages.querySelector('a[href="/admin/leads?status=NEW"]')).toHaveTextContent("2");
    const channels = screen.getByRole("list", { name: "New leads by channel, last 7 days" });
    const channelLink = (href: string) => Array.from(channels.querySelectorAll("a")).find((a) => a.getAttribute("href") === href);
    expect(channelLink("/admin/leads?view=all&channel=linkedin")).toHaveTextContent("LinkedIn2");
    expect(channelLink("/admin/leads?view=all&channel=cold-email")).toHaveTextContent("1");
    expect(screen.getAllByText("$1,500.00").length).toBeGreaterThan(0);
    expect(screen.queryByText("No new leads in the last 7 days.")).not.toBeInTheDocument();
  });

  it("reports the free tools from the daily counter, report entries and tool leads", async () => {
    await ToolDailyCount.create([
      { tool: "deliverability-checker", day: "2026-09-10", checks: 4 },
      { tool: "deliverability-checker", day: "2026-09-05", checks: 3 },
      { tool: "deliverability-checker", day: "2026-08-30", checks: 50 }, // older than 7 days
    ]);
    const toolLead = await createLead({ source: "free-tool", channel: "free-tool", tool: "deliverability-checker", createdAt: ago(1) });
    await LeadActivity.create({ leadId: toolLead._id, type: "tool-report", actor: "website", createdAt: ago(1) });
    const existing = await createLead({ tool: "deliverability-checker" }); // came in 30 days ago
    await LeadActivity.create({ leadId: existing._id, type: "tool-report", actor: "website", createdAt: ago(2) });

    await renderToday();

    expect(value("tools-checks")).toBe("7");
    expect(value("tools-reports")).toBe("2");
    expect(value("tools-leads")).toBe("1");
    expect(screen.queryByText("No checks in the last 7 days.")).not.toBeInTheDocument();
    expect(screen.getByTestId("workspaces-used")).toHaveTextContent("0");
  });
});
