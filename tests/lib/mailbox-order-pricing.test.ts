import { describe, expect, it } from "vitest";

import {
  LARGER_ORDER_MESSAGE,
  domainRange,
  mailboxOrderRuleErrors,
  mailboxOrderTotals,
  type MailboxOrderPrices,
  type MailboxOrderSelection,
} from "@/lib/mailbox-order/pricing";
import { mailboxOrderSchema, parseOwnDomains } from "@/lib/mailbox-order/schema";
import { INFRASTRUCTURE_DEFAULT, infrastructureContentSchema } from "@/lib/site-content/infrastructure";

const PRICES: MailboxOrderPrices = INFRASTRUCTURE_DEFAULT;

function selection(overrides: Partial<MailboxOrderSelection> = {}): MailboxOrderSelection {
  return { googleInboxes: 6, microsoftInboxes: 4, domainChoice: "buy", domainCount: 3, ownDomainCount: 0, ...overrides };
}

function formPayload(overrides: Record<string, unknown> = {}) {
  return {
    googleInboxes: 6,
    microsoftInboxes: 4,
    domainChoice: "buy",
    domainCount: 3,
    ownDomains: "",
    preferredDomainNames: "",
    name: "Sam Lee",
    email: "sam@acme.com",
    company: "Acme",
    website: "acme.com",
    senderNames: "",
    notes: "",
    privacyConsent: true,
    ...overrides,
  };
}

describe("infrastructure content: mailbox order settings", () => {
  it("defaults to a $20 setup fee and 3 to 5 inboxes per domain", () => {
    expect(INFRASTRUCTURE_DEFAULT).toMatchObject({ setupFeeCents: 2000, inboxesPerDomainMin: 3, inboxesPerDomainMax: 5 });
  });

  it("fills the new fields from defaults for a block saved before they existed, without touching saved values", () => {
    const saved = {
      inboxPriceCents: 300,
      inboxMinimum: 8,
      domainPricePerYearCents: 1600,
      workspacePriceCents: 3900,
      workspaceActiveLeads: 7500,
      totalWorkspaces: 20,
      reservedWorkspaces: 2,
      activeLeadPool: 100_000,
      addonPaused: false,
    };
    expect(infrastructureContentSchema.parse(saved)).toEqual({
      ...saved,
      setupFeeCents: 2000,
      inboxesPerDomainMin: 3,
      inboxesPerDomainMax: 5,
    });
  });

  it("rejects a minimum inboxes per domain above the maximum", () => {
    const result = infrastructureContentSchema.safeParse({ ...INFRASTRUCTURE_DEFAULT, inboxesPerDomainMin: 6 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["inboxesPerDomainMin"]);
  });
});

describe("domainRange", () => {
  it.each([
    [5, { min: 1, max: 1, suggested: 1 }],
    [7, { min: 2, max: 2, suggested: 2 }],
    [10, { min: 2, max: 3, suggested: 3 }],
    [12, { min: 3, max: 4, suggested: 3 }],
    [20, { min: 4, max: 6, suggested: 5 }],
    [500, { min: 100, max: 166, suggested: 125 }],
    [1000, { min: 200, max: 333, suggested: 250 }],
  ])("%i inboxes: min ceil(n/5), max floor(n/3), suggested ceil(n/4) clamped", (total, expected) => {
    expect(domainRange(total, PRICES)).toEqual(expected);
  });

  it.each([5, 7, 10, 12, 13, 1000])("never puts fewer than 3 or more than 5 inboxes on a domain (%i inboxes)", (total) => {
    const { min, max, suggested } = domainRange(total, PRICES);
    for (const count of [min, max, suggested]) {
      expect(total / count).toBeGreaterThanOrEqual(3);
      expect(total / count).toBeLessThanOrEqual(5);
    }
  });

  it("uses the lower bound when no count keeps the ratio, and never goes below 1", () => {
    // 7 inboxes at 4 to 5 a domain: ceil(7/5) = 2, floor(7/4) = 1, so 2.
    expect(domainRange(7, { ...PRICES, inboxesPerDomainMin: 4, inboxesPerDomainMax: 5 })).toEqual({ min: 2, max: 2, suggested: 2 });
    // 2 inboxes at 3 to 5 a domain: floor(2/3) = 0, so 1.
    expect(domainRange(2, PRICES)).toEqual({ min: 1, max: 1, suggested: 1 });
  });

  it("follows the saved inboxes per domain", () => {
    expect(domainRange(12, { ...PRICES, inboxesPerDomainMin: 2, inboxesPerDomainMax: 6 })).toEqual({ min: 2, max: 6, suggested: 3 });
  });
});

describe("mailboxOrderRuleErrors", () => {
  it("accepts a valid mixed order", () => {
    expect(mailboxOrderRuleErrors(selection(), PRICES)).toEqual({});
  });

  it("applies the minimum to the total, so either provider can be 0", () => {
    expect(mailboxOrderRuleErrors(selection({ googleInboxes: 5, microsoftInboxes: 0, domainCount: 1 }), PRICES)).toEqual({});
    expect(mailboxOrderRuleErrors(selection({ googleInboxes: 0, microsoftInboxes: 5, domainCount: 1 }), PRICES)).toEqual({});
    expect(mailboxOrderRuleErrors(selection({ googleInboxes: 3, microsoftInboxes: 2, domainCount: 1 }), PRICES)).toEqual({});
    expect(mailboxOrderRuleErrors(selection({ googleInboxes: 2, microsoftInboxes: 2 }), PRICES)).toEqual({
      inboxes: "Order at least 5 inboxes in total.",
    });
  });

  it("caps each provider at 500 with the book a call message", () => {
    expect(mailboxOrderRuleErrors(selection({ googleInboxes: 501 }), PRICES)).toEqual({ googleInboxes: LARGER_ORDER_MESSAGE });
    expect(mailboxOrderRuleErrors(selection({ microsoftInboxes: 501 }), PRICES)).toEqual({ microsoftInboxes: LARGER_ORDER_MESSAGE });
  });

  it("keeps bought domains within ceil(total/5) to floor(total/3)", () => {
    expect(mailboxOrderRuleErrors(selection({ domainCount: 2 }), PRICES)).toEqual({});
    expect(mailboxOrderRuleErrors(selection({ domainCount: 3 }), PRICES)).toEqual({});
    expect(mailboxOrderRuleErrors(selection({ domainCount: 1 }), PRICES).domainCount).toBe(
      "For 10 inboxes, choose 2 to 3 domains. We recommend 3 to 5 inboxes per domain.",
    );
    expect(mailboxOrderRuleErrors(selection({ domainCount: 4 }), PRICES).domainCount).toBeDefined();
  });

  it.each([
    [5, 0, 1, 2, "For 5 inboxes, choose 1 domain. We recommend 3 to 5 inboxes per domain."],
    [4, 3, 2, 3, "For 7 inboxes, choose 2 domains. We recommend 3 to 5 inboxes per domain."],
    [6, 6, 3, 5, "For 12 inboxes, choose 3 to 4 domains. We recommend 3 to 5 inboxes per domain."],
    [500, 500, 250, 334, "For 1000 inboxes, choose 200 to 333 domains. We recommend 3 to 5 inboxes per domain."],
  ])("%i + %i inboxes: accepts %i domains, rejects %i", (googleInboxes, microsoftInboxes, ok, tooMany, message) => {
    expect(mailboxOrderRuleErrors(selection({ googleInboxes, microsoftInboxes, domainCount: ok }), PRICES)).toEqual({});
    expect(mailboxOrderRuleErrors(selection({ googleInboxes, microsoftInboxes, domainCount: tooMany }), PRICES)).toEqual({
      domainCount: message,
    });
  });

  it("own domains keep only the ceil(total/5) minimum", () => {
    // 5 inboxes on 2 of their own domains is allowed: only the minimum applies to own domains.
    expect(mailboxOrderRuleErrors(selection({ googleInboxes: 5, microsoftInboxes: 0, domainChoice: "own", ownDomainCount: 2 }), PRICES)).toEqual({});
    expect(mailboxOrderRuleErrors(selection({ googleInboxes: 6, microsoftInboxes: 6, domainChoice: "own", ownDomainCount: 2 }), PRICES)).toEqual({
      ownDomains: "For 12 inboxes, list at least 3 domains. We recommend 3 to 5 inboxes per domain.",
    });
  });

  it("needs at least ceil(total/5) of their own domains", () => {
    expect(mailboxOrderRuleErrors(selection({ domainChoice: "own", ownDomainCount: 2 }), PRICES)).toEqual({});
    expect(mailboxOrderRuleErrors(selection({ domainChoice: "own", ownDomainCount: 1 }), PRICES)).toEqual({
      ownDomains: "For 10 inboxes, list at least 2 domains. We recommend 3 to 5 inboxes per domain.",
    });
  });
});

describe("mailboxOrderTotals", () => {
  it("monthly = inboxes x price; first invoice = month + a year of domains + setup fee, in whole cents", () => {
    expect(mailboxOrderTotals(selection(), PRICES)).toEqual({
      totalInboxes: 10,
      boughtDomains: 3,
      monthlyCents: 2500,
      domainsPerYearCents: 4200,
      setupFeeCents: 2000,
      firstInvoiceCents: 8700,
    });
  });

  it("charges nothing for their own domains", () => {
    expect(mailboxOrderTotals(selection({ domainChoice: "own", ownDomainCount: 2 }), PRICES)).toMatchObject({
      boughtDomains: 0,
      domainsPerYearCents: 0,
      firstInvoiceCents: 4500,
    });
  });

  it("uses whatever prices it is given", () => {
    const prices = { ...PRICES, inboxPriceCents: 299, domainPricePerYearCents: 1599, setupFeeCents: 2500 };
    expect(mailboxOrderTotals(selection(), prices).firstInvoiceCents).toBe(10 * 299 + 3 * 1599 + 2500);
  });
});

describe("parseOwnDomains", () => {
  it("normalizes, splits on lines, commas and spaces, and drops duplicates", () => {
    expect(parseOwnDomains("https://www.Acme.com/about\nacme.com, getacme.io  tryacme.co")).toEqual({
      domains: ["acme.com", "getacme.io", "tryacme.co"],
      invalid: [],
    });
  });

  it("reports what isn't a domain", () => {
    expect(parseOwnDomains("acme.com\nnot a domain").invalid).toEqual(["not", "a", "domain"]);
  });
});

describe("mailboxOrderSchema", () => {
  it("accepts a valid order and keeps only the chosen domain option's fields", () => {
    const result = mailboxOrderSchema(PRICES).parse(formPayload({ ownDomains: "ignored.com", preferredDomainNames: "getacme.com" }));
    expect(result).toMatchObject({ domainChoice: "buy", domainCount: 3, ownDomains: [], preferredDomainNames: "getacme.com" });
    expect(result.website).toBe("https://acme.com");
  });

  it("parses their own domains into a list", () => {
    const result = mailboxOrderSchema(PRICES).parse(
      formPayload({ domainChoice: "own", ownDomains: "acme.io\nacme.co", preferredDomainNames: "dropped.com" }),
    );
    expect(result).toMatchObject({ ownDomains: ["acme.io", "acme.co"], domainCount: 0, preferredDomainNames: "" });
  });

  it("reports rule errors on their own fields", () => {
    const result = mailboxOrderSchema(PRICES).safeParse(formPayload({ googleInboxes: 2, microsoftInboxes: 1 }));
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(["inboxes"]);
  });

  it("reports invalid own domains", () => {
    const result = mailboxOrderSchema(PRICES).safeParse(formPayload({ domainChoice: "own", ownDomains: "acme.io\nlocalhost" }));
    expect(result.error?.issues[0]).toMatchObject({ path: ["ownDomains"], message: "These don't look like domains: localhost" });
  });

  it("requires contact details and the privacy box", () => {
    const result = mailboxOrderSchema(PRICES).safeParse(formPayload({ name: "", email: "x", company: "", website: "", privacyConsent: false }));
    expect(new Set(result.error?.issues.map((issue) => issue.path[0]))).toEqual(
      new Set(["name", "email", "company", "website", "privacyConsent"]),
    );
  });
});
