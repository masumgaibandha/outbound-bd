// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Resend is never really called: every email lands in this mock.
const sendMock = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendMock };
  },
}));

// Prices come from the infrastructure content block; the real reader is
// cached by Next, so each test sets what "the database" holds here.
const getSiteContentMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/get-site-content", () => ({ getSiteContent: getSiteContentMock }));

import { POST } from "@/app/api/mailbox-order/route";
import { MAILBOX_ORDER_REFERENCE_PATTERN } from "@/lib/mailbox-order/reference";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";
import { INFRASTRUCTURE_DEFAULT, type InfrastructureContent } from "@/lib/site-content/infrastructure";

let ipCounter = 0;
function request(body: unknown, ip = `198.51.100.${++ipCounter}`) {
  return new Request("http://localhost:3000/api/mailbox-order", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

function payload(overrides: Record<string, unknown> = {}) {
  return {
    googleInboxes: 6,
    microsoftInboxes: 4,
    domainChoice: "buy",
    domainCount: 3,
    ownDomains: "",
    preferredDomainNames: "getacme.com",
    name: "Sam Lee",
    email: "Sam@Acme.com",
    company: "Acme",
    website: "acme.com",
    senderNames: "Sam Lee\nJo Park",
    notes: "Need them by Friday",
    privacyConsent: true,
    honeypot: "",
    startedAt: Date.now() - 5000,
    ...overrides,
  };
}

function emailsTo(address: string) {
  return sendMock.mock.calls.filter(([message]) => message.to === address);
}

function useDatabasePrices(prices: Partial<InfrastructureContent> = {}) {
  getSiteContentMock.mockImplementation(async (key: string) => {
    if (key !== "infrastructure") throw new Error(`unexpected content key ${key}`);
    return { ...INFRASTRUCTURE_DEFAULT, ...prices };
  });
}

beforeAll(async () => {
  await connectToDatabase();
});

beforeEach(async () => {
  await Promise.all([Inquiry.deleteMany({}), LeadActivity.deleteMany({})]);
  sendMock.mockReset();
  sendMock.mockResolvedValue({ data: { id: "email_1" }, error: null });
  useDatabasePrices();
  vi.unstubAllEnvs();
  vi.stubEnv("RESEND_API_KEY", "test-resend-key");
  vi.stubEnv("RESEND_FROM_EMAIL", "Outbound BD <notifications@updates.outboundbd.com>");
  vi.stubEnv("CONTACT_NOTIFICATION_EMAIL", "hello@outboundbd.com");
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("POST /api/mailbox-order", () => {
  it("saves a tagged lead with one order timeline entry, priced from the database", async () => {
    const response = await POST(request(payload()));
    expect(response.status).toBe(201);
    const { ok, reference } = await response.json();
    expect(ok).toBe(true);
    expect(reference).toMatch(MAILBOX_ORDER_REFERENCE_PATTERN);

    const lead = await Inquiry.findOne({ email: "sam@acme.com" }).lean<Record<string, unknown>>();
    expect(lead).toMatchObject({
      source: "mailbox-order",
      channel: "website-form",
      name: "Sam Lee",
      company: "Acme",
      website: "https://acme.com",
      domain: "acme.com",
      tags: ["mailbox-order"],
      status: "NEW",
    });

    const activities = await LeadActivity.find({ leadId: lead?._id }).lean();
    expect(activities).toHaveLength(1);
    expect(activities[0]).toMatchObject({
      type: "mailbox-order",
      actor: "website",
      details: {
        Reference: reference,
        "Google Workspace inboxes": "6",
        "Microsoft 365 inboxes": "4",
        "Total inboxes": "10",
        Domains: "3 domains bought by us",
        "Preferred domain names": "getacme.com",
        "Sender names": "Sam Lee\nJo Park",
        Notes: "Need them by Friday",
        "Monthly total": "$25 per month",
        "Domains per year": "$42 per year",
        "Setup fee": "$20 one-time",
        "First invoice total": "$87",
        "Inbox price used": "$2.50 per inbox per month",
        "Domain price used": "$14 per domain per year",
        "Setup fee used": "$20 per order",
        monthlyCents: "2500",
        domainsPerYearCents: "4200",
        setupFeeCents: "2000",
        firstInvoiceCents: "8700",
      },
    });
  });

  it("prices with the database values, never the browser's", async () => {
    useDatabasePrices({ inboxPriceCents: 300, domainPricePerYearCents: 1500, setupFeeCents: 2500 });
    const response = await POST(request(payload({ monthlyCents: 1, firstInvoiceCents: 1, inboxPriceCents: 1 })));
    expect(response.status).toBe(201);
    const activity = await LeadActivity.findOne({ type: "mailbox-order" }).lean<{ details: Record<string, string> }>();
    expect(activity?.details).toMatchObject({
      monthlyCents: "3000",
      domainsPerYearCents: "4500",
      setupFeeCents: "2500",
      firstInvoiceCents: "10000",
      inboxPriceCents: "300",
      "Inbox price used": "$3 per inbox per month",
    });
  });

  it("checks the rules with the database's own minimum and inboxes per domain", async () => {
    useDatabasePrices({ inboxMinimum: 12 });
    const response = await POST(request(payload()));
    expect(response.status).toBe(400);
    expect((await response.json()).fieldErrors).toEqual({ inboxes: "Order at least 12 inboxes in total." });
    expect(await Inquiry.countDocuments()).toBe(0);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it.each([
    [{ googleInboxes: 501 }, "googleInboxes", "For larger orders, book a call"],
    [{ domainCount: 4 }, "domainCount", "For 10 inboxes, choose 2 to 3 domains. We recommend 3 to 5 inboxes per domain."],
    [
      { googleInboxes: 5, microsoftInboxes: 0, domainCount: 2 },
      "domainCount",
      "For 5 inboxes, choose 1 domain. We recommend 3 to 5 inboxes per domain.",
    ],
    [
      { googleInboxes: 4, microsoftInboxes: 3, domainCount: 3 },
      "domainCount",
      "For 7 inboxes, choose 2 domains. We recommend 3 to 5 inboxes per domain.",
    ],
    [
      { googleInboxes: 6, microsoftInboxes: 6, domainCount: 5 },
      "domainCount",
      "For 12 inboxes, choose 3 to 4 domains. We recommend 3 to 5 inboxes per domain.",
    ],
    [
      { googleInboxes: 500, microsoftInboxes: 500, domainCount: 334 },
      "domainCount",
      "For 1000 inboxes, choose 200 to 333 domains. We recommend 3 to 5 inboxes per domain.",
    ],
    [
      { domainChoice: "own", ownDomains: "acme.io" },
      "ownDomains",
      "For 10 inboxes, list at least 2 domains. We recommend 3 to 5 inboxes per domain.",
    ],
  ])("rejects %j", async (overrides, field, message) => {
    const response = await POST(request(payload(overrides)));
    expect(response.status).toBe(400);
    expect((await response.json()).fieldErrors).toEqual({ [field]: message });
  });

  it("accepts their own domains at no domain charge", async () => {
    const response = await POST(request(payload({ domainChoice: "own", ownDomains: "acme.io\nhttps://www.acme.co" })));
    expect(response.status).toBe(201);
    const activity = await LeadActivity.findOne({ type: "mailbox-order" }).lean<{ details: Record<string, string> }>();
    expect(activity?.details).toMatchObject({
      Domains: "Your own: acme.io, acme.co",
      "Domains per year": "No charge (your own domains)",
      firstInvoiceCents: "4500",
    });
    expect(activity?.details).not.toHaveProperty("Preferred domain names");
  });

  it("adds the order to an open lead with the same email, keeping its stage", async () => {
    const existing = await Inquiry.create({
      name: "Sam Lee",
      email: "sam@acme.com",
      source: "contact",
      channel: "website-form",
      status: "PROPOSAL_SENT",
    });
    const response = await POST(request(payload()));
    expect(response.status).toBe(201);

    expect(await Inquiry.countDocuments()).toBe(1);
    const lead = await Inquiry.findById(existing._id).lean<Record<string, unknown>>();
    expect(lead).toMatchObject({
      source: "contact",
      status: "PROPOSAL_SENT",
      company: "Acme",
      website: "https://acme.com",
      tags: ["mailbox-order"],
    });
    const activity = await LeadActivity.findOne({ leadId: existing._id }).lean<Record<string, unknown>>();
    expect(activity).toMatchObject({ type: "mailbox-order", changedFields: ["company", "website"] });
  });

  it("treats an identical order within 5 minutes as a double submit: same reference, nothing new written or sent", async () => {
    const first = await (await POST(request(payload()))).json();
    sendMock.mockClear();
    const second = await POST(request(payload()));
    expect(second.status).toBe(201);
    expect((await second.json()).reference).toBe(first.reference);
    expect(await LeadActivity.countDocuments()).toBe(1);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("keeps a different second order as its own entry with its own reference", async () => {
    const first = await (await POST(request(payload()))).json();
    const second = await (await POST(request(payload({ googleInboxes: 10 })))).json();
    expect(second.reference).not.toBe(first.reference);
    expect(await Inquiry.countDocuments()).toBe(1);
    expect(await LeadActivity.countDocuments({ type: "mailbox-order" })).toBe(2);
  });

  it("emails staff in the contact form's style, keyed on the order reference", async () => {
    const { reference } = await (await POST(request(payload()))).json();
    const [[message, options]] = emailsTo("hello@outboundbd.com");
    expect(message.subject).toBe(`New inbox order ${reference} - Acme (10 inboxes)`);
    expect(message.replyTo).toBe("sam@acme.com");
    for (const line of [
      "Source: Inbox order",
      `Reference: ${reference}`,
      "Google Workspace inboxes: 6",
      "Microsoft 365 inboxes: 4",
      "Domains: 3 domains bought by us",
      "Monthly total: $25 per month",
      "Domains per year: $42 per year",
      "Setup fee: $20 one-time",
      "First invoice total: $87",
    ]) {
      expect(message.text).toContain(line);
    }
    expect(message.html).toContain("First invoice total");
    expect(options).toEqual({ idempotencyKey: `contact-submission-${reference}` });
  });

  it("sends the customer a plain-text confirmation, replies to masum@outboundbd.com", async () => {
    const { reference } = await (await POST(request(payload()))).json();
    const [[message, options]] = emailsTo("sam@acme.com");
    expect(message.subject).toBe(`Your inbox order request ${reference}`);
    expect(message.replyTo).toBe("masum@outboundbd.com");
    expect(message).not.toHaveProperty("html");
    expect(message.text).toBe(
      [
        "Hi Sam,",
        "",
        "Thanks for your order request. Here is what you asked for:",
        "",
        "- Google Workspace inboxes: 6",
        "- Microsoft 365 inboxes: 4",
        "- Domains: 3 domains bought by us",
        "- Monthly total: $25 per month",
        "- Domains per year: $42 per year",
        "- Setup fee: $20 one-time",
        "- First invoice total: $87",
        "",
        "This is a request, not a payment. We'll review it and email you an invoice through Payoneer or Wise, usually within one business day. Inboxes are ready within 2 business days after payment.",
        "",
        `Your reference is ${reference}. Reply to this email if anything needs changing.`,
        "",
        "Abdullah Masum",
        "Founder, Outbound BD",
      ].join("\n"),
    );
    expect(options).toEqual({ idempotencyKey: `mailbox-order-confirmation-${reference}` });
  });

  it("still saves the order when both emails fail", async () => {
    sendMock.mockResolvedValue({ data: null, error: { message: "down" } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(request(payload()));
    expect(response.status).toBe(201);
    expect(await LeadActivity.countDocuments({ type: "mailbox-order" })).toBe(1);
  });

  it("silently drops a honeypot submission", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const response = await POST(request(payload({ honeypot: "filled" })));
    expect(response.status).toBe(201);
    expect(await Inquiry.countDocuments()).toBe(0);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("counts orders on an existing lead toward the per-IP rate limit", async () => {
    await Inquiry.create({ name: "Sam Lee", email: "sam@acme.com", source: "contact", channel: "website-form", status: "NEW" });
    const ip = "203.0.113.99";
    for (const google of [6, 7, 8]) {
      expect((await POST(request(payload({ googleInboxes: google }), ip))).status).toBe(201);
    }
    expect((await POST(request(payload({ googleInboxes: 9 }), ip))).status).toBe(429);
  });
});
