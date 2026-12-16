// @vitest-environment jsdom
// Must be the first import — sets MONGODB_URI to an isolated in-memory
// instance before mongoose.ts / the repository are imported. Auth is
// enforced by the shared `/admin` layout (see agency-admin-layout.test.tsx).
import { mongod } from "../../helpers/mongodb-memory-server";

import { render, screen } from "@testing-library/react";
import mongoose from "mongoose";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

// Every admin page checks the session first (requireAdminPage); that check has its own tests.
vi.mock("@/lib/agency-admin/page-guard", () => ({
  requireAdminPage: async () => ({ actor: "Masum", sessionId: "64b000000000000000000001" }),
}));

// `CreateClientForm` (rendered here for a WON lead with no client yet)
// calls `useRouter()` — real in the app's actual router context, but RTL
// renders outside of one, so it needs a stub. `notFound` (used by the page
// itself) must still be the real implementation.
vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/navigation")>();
  return { ...actual, useRouter: () => ({ push: vi.fn() }) };
});

// The create form's suggested prices come from the pricing content block;
// the TS default stands in for it here (unstable_cache needs a Next runtime).
vi.mock("@/lib/site-content/get-site-content", async () => {
  const { PRICING_DEFAULT } = await import("@/lib/site-content/pricing");
  return { getSiteContent: vi.fn(async () => PRICING_DEFAULT) };
});

import { connectToDatabase } from "@/lib/mongoose";
import { Client } from "@/lib/models/client";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import AdminLeadDetailPage from "@/app/admin/(panel)/leads/[id]/page";

afterEach(async () => {
  await Promise.all([Inquiry.deleteMany({}), Client.deleteMany({}), LeadActivity.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

async function createLead(overrides: Partial<Record<string, unknown>> = {}) {
  return Inquiry.create({
    source: "contact",
    name: "Alex Prospect",
    email: "alex@example.com",
    website: "https://acme.example.com",
    service: "cold-email-outreach",
    budgetRange: "2k-plus",
    privacyConsent: true,
    status: "NEW",
    ...overrides,
  });
}

describe("AdminLeadDetailPage", () => {
  it("shows every stored field, including UTM attribution and landing path", async () => {
    await connectToDatabase();
    const created = await createLead({
      attribution: { utmSource: "facebook", utmCampaign: "spring-promo", landingPath: "/agencies" },
    });

    const element = await AdminLeadDetailPage({ params: Promise.resolve({ id: String(created._id) }) });
    render(element);

    expect(screen.getByText("Alex Prospect")).toBeInTheDocument();
    expect(screen.getByText("alex@example.com")).toBeInTheDocument();
    expect(screen.getByText("facebook")).toBeInTheDocument();
    expect(screen.getByText("spring-promo")).toBeInTheDocument();
    expect(screen.getByText("/agencies")).toBeInTheDocument();
  });

  it("renders a mailto link and a website link with rel noopener noreferrer, target _blank", async () => {
    const created = await createLead();
    const element = await AdminLeadDetailPage({ params: Promise.resolve({ id: String(created._id) }) });
    render(element);

    const mailLink = screen.getByText("alex@example.com").closest("a");
    expect(mailLink?.getAttribute("href")).toBe("mailto:alex@example.com");

    const websiteLink = screen.getByText("https://acme.example.com").closest("a");
    expect(websiteLink?.getAttribute("target")).toBe("_blank");
    expect(websiteLink?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("shows only the creation entry in the timeline for a lead with no activity", async () => {
    const created = await createLead();
    const element = await AdminLeadDetailPage({ params: Promise.resolve({ id: String(created._id) }) });
    render(element);

    expect(screen.getByText(/^Lead created · Contact form/)).toBeInTheDocument();
  });

  it("shows notes and stage changes newest first, with who made them", async () => {
    const created = await createLead();
    await LeadActivity.create([
      { leadId: created._id, type: "note", actor: "qa-admin", text: "First note", createdAt: new Date("2026-09-01T00:00:00Z") },
      { leadId: created._id, type: "status", actor: "qa-admin", fromStatus: "NEW", toStatus: "REPLIED", createdAt: new Date("2026-09-02T00:00:00Z") },
      { leadId: created._id, type: "note", actor: "qa-admin", text: "Second note", createdAt: new Date("2026-09-03T00:00:00Z") },
    ]);

    const element = await AdminLeadDetailPage({ params: Promise.resolve({ id: String(created._id) }) });
    render(element);

    const noteTexts = screen.getAllByText(/^(First|Second) note$/).map((node) => node.textContent);
    expect(noteTexts).toEqual(["Second note", "First note"]);
    expect(screen.getByText("Replied", { selector: "strong" })).toBeInTheDocument();
  });

  it("shows a merged form submission with what was sent and which empty fields it filled", async () => {
    const created = await createLead();
    await LeadActivity.create({
      leadId: created._id,
      type: "form-resubmitted",
      actor: "website",
      details: { source: "agencies-landing", Budget: "$2,000+ / month", Goals: "Twenty meetings a month" },
      changedFields: ["budgetRange"],
      createdAt: new Date("2026-09-04T00:00:00Z"),
    });

    const element = await AdminLeadDetailPage({ params: Promise.resolve({ id: String(created._id) }) });
    render(element);

    expect(screen.getByText("Submitted the agencies landing page")).toBeInTheDocument();
    expect(screen.getByText("Twenty meetings a month")).toBeInTheDocument();
    expect(screen.getByText("Added to the lead, which had no budget yet.")).toBeInTheDocument();
  });

  it("shows a neutral message (not the create form) for a non-WON lead with no client yet", async () => {
    const created = await createLead({ status: "CONTACTED" });
    const element = await AdminLeadDetailPage({ params: Promise.resolve({ id: String(created._id) }) });
    render(element);

    expect(screen.getByText("Available once this lead is marked Won.")).toBeInTheDocument();
    expect(screen.queryByText("Create client")).not.toBeInTheDocument();
  });

  it("shows the prefilled create-client form for a WON lead with no client yet", async () => {
    const created = await createLead({ status: "WON", company: "Acme Co" });
    const element = await AdminLeadDetailPage({ params: Promise.resolve({ id: String(created._id) }) });
    render(element);

    expect(screen.getByText("Create client")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Alex Prospect")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Acme Co")).toBeInTheDocument();
    expect(screen.getByDisplayValue("alex@example.com")).toBeInTheDocument();
  });

  it("shows a link to the existing client instead of the form once one has been created", async () => {
    const created = await createLead({ status: "WON" });
    const client = await Client.create({
      name: "Alex Prospect",
      company: "Acme",
      email: "alex@example.com",
      website: "https://acme.example.com",
      sourceInquiryId: created._id,
      plan: "LAUNCH",
      monthlyAmountCents: 49900,
      currency: "USD",
      billingDayOfMonth: 1,
      startDate: new Date(),
      status: "ACTIVE",
    });

    const element = await AdminLeadDetailPage({ params: Promise.resolve({ id: String(created._id) }) });
    render(element);

    expect(screen.queryByText("Create client")).not.toBeInTheDocument();
    const link = screen.getByText("View client →");
    expect(link.closest("a")?.getAttribute("href")).toBe(`/admin/clients/${String(client._id)}`);
  });

  it("404s for a malformed id and for a well-formed but nonexistent id", async () => {
    await expect(
      AdminLeadDetailPage({ params: Promise.resolve({ id: "not-an-id" }) }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");

    await expect(
      AdminLeadDetailPage({ params: Promise.resolve({ id: new mongoose.Types.ObjectId().toString() }) }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});
