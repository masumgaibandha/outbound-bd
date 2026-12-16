// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));

const revalidatePathMock = vi.hoisted(() => vi.fn());
const updateTagMock = vi.hoisted(() => vi.fn());
// unstable_cache passes straight through, so getSiteContent() reads the database every time.
vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
  updateTag: updateTagMock,
  unstable_cache: (fn: () => Promise<unknown>) => fn,
}));

import {
  resetSiteContentAction,
  saveFounderStatsAction,
  saveInfrastructureAction,
  savePricingAction,
  saveTestimonialsAction,
} from "@/app/admin/(panel)/content/actions";
import { NOT_AUTHORIZED_MESSAGE, ORIGIN_REJECTED_MESSAGE } from "@/lib/agency-admin/messages";
import { RATE_LIMIT_COLLECTION } from "@/lib/masterclass/rate-limit";
import { SiteContent } from "@/lib/models/site-content";
import { connectToDatabase } from "@/lib/mongoose";
import { FOUNDER_STATS_DEFAULT, type FounderStatsContent } from "@/lib/site-content/founder-stats";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";
import { INFRASTRUCTURE_DEFAULT } from "@/lib/site-content/infrastructure";
import { PRICING_DEFAULT, type PricingContent } from "@/lib/site-content/pricing";
import { TESTIMONIALS_DEFAULT, type TestimonialsContent } from "@/lib/site-content/testimonials";
import { basicAuthHeader, mockAdminRequestHeaders, stubAgencyAdminEnv } from "../helpers/agency-admin-request";

const KEY = "founder-stats" as const;
const EDITED: FounderStatsContent = {
  ...FOUNDER_STATS_DEFAULT,
  upworkJobs: 300,
  upworkHours: "23,000+",
  upworkJobSuccess: "99%",
  fiverrCompletedOrders: 130,
};

type StatsFormValues = Partial<Record<keyof FounderStatsContent, string | number | boolean>>;

function statsForm(values: StatsFormValues = EDITED, version: string | number = 0) {
  const formData = new FormData();
  for (const [name, value] of Object.entries({ ...EDITED, ...values })) {
    // A browser sends nothing for an unchecked checkbox.
    if (value === false) continue;
    formData.set(name, value === true ? "on" : String(value));
  }
  formData.set("version", String(version));
  return formData;
}

function expectNoRefresh() {
  expect(updateTagMock).not.toHaveBeenCalled();
  expect(revalidatePathMock).not.toHaveBeenCalled();
}

function expectRefreshed() {
  expect(updateTagMock).toHaveBeenCalledWith("site-content:founder-stats");
  for (const path of SITE_CONTENT_REGISTRY[KEY].paths) expect(revalidatePathMock).toHaveBeenCalledWith(path);
  expect(revalidatePathMock).toHaveBeenCalledWith("/admin/content");
  expect(revalidatePathMock).toHaveBeenCalledWith("/admin/content/founder-stats");
}

beforeAll(async () => {
  await connectToDatabase();
  await SiteContent.init();
});

beforeEach(async () => {
  const connection = await connectToDatabase();
  await Promise.all([
    SiteContent.deleteMany({}),
    connection.connection.db?.collection(RATE_LIMIT_COLLECTION).deleteMany({}),
  ]);
  vi.unstubAllEnvs();
  stubAgencyAdminEnv();
});

afterEach(() => {
  vi.unstubAllEnvs();
  headersMock.mockReset();
  revalidatePathMock.mockReset();
  updateTagMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("saveFounderStatsAction", () => {
  it("saves version 1, refreshes the cache tag and every page, and the site then shows it", async () => {
    mockAdminRequestHeaders(headersMock);
    const result = await saveFounderStatsAction(statsForm({ upworkJobs: " 300 " }));

    expect(result).toEqual({
      ok: true,
      message: "Saved. The live pages now show these values.",
      version: 1,
      values: EDITED,
    });
    expect((await SiteContent.findOne({ key: KEY }).lean())?.data).toEqual(EDITED);
    expectRefreshed();
    expect(await getSiteContent(KEY)).toEqual(EDITED);
  });

  it("saves an unchecked Top Rated box as false and converts counts to numbers", async () => {
    mockAdminRequestHeaders(headersMock);
    const result = await saveFounderStatsAction(statsForm({ upworkTopRated: false, directProjects: "1,050" }));

    expect(result).toMatchObject({ ok: true, values: { upworkTopRated: false, directProjects: 1050 } });
    expect((await SiteContent.findOne({ key: KEY }).lean())?.data).toMatchObject({ upworkTopRated: false, directProjects: 1050 });
  });

  it("saves again on top of the version it was based on", async () => {
    mockAdminRequestHeaders(headersMock);
    await saveFounderStatsAction(statsForm());
    const result = await saveFounderStatsAction(statsForm({ upworkJobs: "301" }, 1));

    expect(result).toMatchObject({ ok: true, version: 2, values: { upworkJobs: 301 } });
    expect(await getSiteContent(KEY)).toMatchObject({ upworkJobs: 301 });
  });

  it("refuses a save based on a stale version and keeps the newer values", async () => {
    mockAdminRequestHeaders(headersMock);
    await saveFounderStatsAction(statsForm({ upworkJobs: "301" }));
    revalidatePathMock.mockReset();
    updateTagMock.mockReset();

    // A second tab opened before that save, so it still says version 0.
    const stale = await saveFounderStatsAction(statsForm({ upworkJobs: "999" }, 0));
    expect(stale.ok).toBe(false);
    expect(stale.message).toMatch(/Someone saved this content after you opened the page/);
    expectNoRefresh();
    expect(await getSiteContent(KEY)).toMatchObject({ upworkJobs: 301 });
  });

  it("returns per-field errors and saves nothing for invalid values", async () => {
    mockAdminRequestHeaders(headersMock);
    const result = await saveFounderStatsAction(statsForm({ upworkJobs: "lots", upworkJobSuccess: "150%" }));

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors).toEqual({
      upworkJobs: "Enter a whole number, such as 245",
      upworkJobSuccess: "Use a percentage from 0% to 100%, such as 100%",
    });
    expect(await SiteContent.countDocuments()).toBe(0);
    expectNoRefresh();
  });

  it("rejects a missing field and a bad version", async () => {
    mockAdminRequestHeaders(headersMock);
    const missing = statsForm();
    missing.delete("upworkHours");
    expect((await saveFounderStatsAction(missing)).ok).toBe(false);
    expect(await saveFounderStatsAction(statsForm(EDITED, "abc"))).toEqual({
      ok: false,
      message: "Invalid version. Reload the page and try again.",
    });
    expect(await saveFounderStatsAction(statsForm(EDITED, -1))).toMatchObject({ ok: false });
    expect(await SiteContent.countDocuments()).toBe(0);
  });

  it("refuses wrong credentials before touching the database", async () => {
    mockAdminRequestHeaders(headersMock, { authorization: basicAuthHeader("qa-agency-admin", "wrong") });
    expect(await saveFounderStatsAction(statsForm())).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
    mockAdminRequestHeaders(headersMock, { authorization: null });
    expect(await saveFounderStatsAction(statsForm())).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
    expect(await SiteContent.countDocuments()).toBe(0);
    expectNoRefresh();
  });

  it("refuses a cross-origin request even with valid credentials", async () => {
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example" });
    expect(await saveFounderStatsAction(statsForm())).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    mockAdminRequestHeaders(headersMock, { origin: null });
    expect(await saveFounderStatsAction(statsForm())).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await SiteContent.countDocuments()).toBe(0);
    expectNoRefresh();
  });
});

describe("resetSiteContentAction", () => {
  it("deletes the saved values, refreshes, and the site goes back to the TS default", async () => {
    mockAdminRequestHeaders(headersMock);
    await saveFounderStatsAction(statsForm());
    revalidatePathMock.mockReset();
    updateTagMock.mockReset();

    const result = await resetSiteContentAction(KEY, 1);
    expect(result).toEqual({
      ok: true,
      message: "Reset. The live pages now show the built-in defaults.",
      version: 0,
      values: FOUNDER_STATS_DEFAULT,
    });
    expect(await SiteContent.countDocuments()).toBe(0);
    expectRefreshed();
    expect(await getSiteContent(KEY)).toEqual(FOUNDER_STATS_DEFAULT);
  });

  it("refuses a reset based on a stale version", async () => {
    mockAdminRequestHeaders(headersMock);
    await saveFounderStatsAction(statsForm());
    await saveFounderStatsAction(statsForm({ upworkJobs: "301" }, 1));
    revalidatePathMock.mockReset();
    updateTagMock.mockReset();

    const result = await resetSiteContentAction(KEY, 1);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Someone saved this content/);
    expect(await getSiteContent(KEY)).toMatchObject({ upworkJobs: 301 });
    expectNoRefresh();
  });

  it("refuses an unknown block or a bad version", async () => {
    mockAdminRequestHeaders(headersMock);
    expect(await resetSiteContentAction("case-studies", 0)).toEqual({ ok: false, message: "Unknown content block." });
    expect(await resetSiteContentAction("__proto__", 0)).toEqual({ ok: false, message: "Unknown content block." });
    expect((await resetSiteContentAction(KEY, 1.5)).ok).toBe(false);
    expectNoRefresh();
  });

  it("refuses wrong credentials and cross-origin requests", async () => {
    mockAdminRequestHeaders(headersMock);
    await saveFounderStatsAction(statsForm());

    mockAdminRequestHeaders(headersMock, { authorization: basicAuthHeader("qa-agency-admin", "wrong") });
    expect(await resetSiteContentAction(KEY, 1)).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example" });
    expect(await resetSiteContentAction(KEY, 1)).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await SiteContent.countDocuments()).toBe(1);
  });
});

describe("saveTestimonialsAction", () => {
  function testimonialsForm(content: unknown, version = 0) {
    const formData = new FormData();
    formData.set("content", typeof content === "string" ? content : JSON.stringify(content));
    formData.set("version", String(version));
    return formData;
  }

  const reordered: TestimonialsContent = {
    items: [...TESTIMONIALS_DEFAULT.items].reverse().map((item, index) => (index === 0 ? { ...item, hidden: true } : item)),
  };

  it("saves the edited list, refreshes the testimonial pages, and the site then shows it", async () => {
    mockAdminRequestHeaders(headersMock);
    const result = await saveTestimonialsAction(testimonialsForm(reordered));

    expect(result).toMatchObject({ ok: true, version: 1, values: reordered });
    expect(updateTagMock).toHaveBeenCalledWith("site-content:testimonials");
    for (const path of SITE_CONTENT_REGISTRY.testimonials.paths) expect(revalidatePathMock).toHaveBeenCalledWith(path);
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/content/testimonials");
    expect(await getSiteContent("testimonials")).toEqual(reordered);
  });

  it("keys field errors by list position", async () => {
    mockAdminRequestHeaders(headersMock);
    const invalid = { items: TESTIMONIALS_DEFAULT.items.map((item, index) => (index === 2 ? { ...item, quote: " " } : item)) };
    const result = await saveTestimonialsAction(testimonialsForm(invalid));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors).toEqual({ "items.2.quote": "Enter the quote" });
    expect(await SiteContent.countDocuments()).toBe(0);
    expectNoRefresh();
  });

  it("rejects malformed JSON and a stale version", async () => {
    mockAdminRequestHeaders(headersMock);
    expect(await saveTestimonialsAction(testimonialsForm("{not json"))).toMatchObject({ ok: false });
    expect(await SiteContent.countDocuments()).toBe(0);

    await saveTestimonialsAction(testimonialsForm(reordered));
    const stale = await saveTestimonialsAction(testimonialsForm(TESTIMONIALS_DEFAULT, 0));
    expect(stale.message).toMatch(/Someone saved this content/);
    expect(await getSiteContent("testimonials")).toEqual(reordered);
  });

  it("refuses wrong credentials and cross-origin requests", async () => {
    mockAdminRequestHeaders(headersMock, { authorization: basicAuthHeader("qa-agency-admin", "wrong") });
    expect(await saveTestimonialsAction(testimonialsForm(reordered))).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example" });
    expect(await saveTestimonialsAction(testimonialsForm(reordered))).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await SiteContent.countDocuments()).toBe(0);
    expectNoRefresh();
  });

  it("resets to the TS default", async () => {
    mockAdminRequestHeaders(headersMock);
    await saveTestimonialsAction(testimonialsForm(reordered));
    expect(await resetSiteContentAction("testimonials", 1)).toMatchObject({ ok: true, version: 0, values: TESTIMONIALS_DEFAULT });
    expect(await getSiteContent("testimonials")).toEqual(TESTIMONIALS_DEFAULT);
  });
});


describe("savePricingAction", () => {
  function pricingForm(content: unknown, version = 0) {
    const formData = new FormData();
    formData.set("content", JSON.stringify(content));
    formData.set("version", String(version));
    return formData;
  }

  function editedPricing(): PricingContent {
    const content = structuredClone(PRICING_DEFAULT);
    content.plans[0].monthlyPriceCents = 45_000;
    content.plans[0].name = "Starter";
    content.terms = ["Edited term."];
    return content;
  }

  it("saves, refreshes every pricing page including each service page, and the site then shows it", async () => {
    mockAdminRequestHeaders(headersMock);
    const result = await savePricingAction(pricingForm(editedPricing()));

    expect(result).toMatchObject({ ok: true, version: 1, values: editedPricing() });
    expect(updateTagMock).toHaveBeenCalledWith("site-content:pricing");
    for (const path of ["/", "/pricing", "/agencies", "/contact", "/services/cold-email-outreach"]) {
      expect(revalidatePathMock).toHaveBeenCalledWith(path);
    }
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/content/pricing");
    expect(await getSiteContent("pricing")).toEqual(editedPricing());
  });

  it("keys field errors by path and saves nothing", async () => {
    mockAdminRequestHeaders(headersMock);
    const invalid = editedPricing();
    invalid.plans[1].setupPriceCents = 12.5;
    invalid.plans[2].features = [];
    const result = await savePricingAction(pricingForm(invalid));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors).toEqual({
      "plans.1.setupPriceCents": "Use whole cents",
      "plans.2.features": "Add at least one feature",
    });
    expect(await SiteContent.countDocuments()).toBe(0);
    expectNoRefresh();
  });

  it("refuses to leave the site without any monthly price", async () => {
    mockAdminRequestHeaders(headersMock);
    const allContact = editedPricing();
    for (const plan of allContact.plans) plan.monthlyPriceCents = null;
    const result = await savePricingAction(pricingForm(allContact));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors?.plans).toMatch(/At least one plan needs a monthly price/);
  });

  it("refuses wrong credentials, cross-origin requests and a stale version", async () => {
    mockAdminRequestHeaders(headersMock, { authorization: basicAuthHeader("qa-agency-admin", "wrong") });
    expect(await savePricingAction(pricingForm(editedPricing()))).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example" });
    expect(await savePricingAction(pricingForm(editedPricing()))).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await SiteContent.countDocuments()).toBe(0);

    mockAdminRequestHeaders(headersMock);
    await savePricingAction(pricingForm(editedPricing()));
    const stale = await savePricingAction(pricingForm(PRICING_DEFAULT, 0));
    expect(stale.message).toMatch(/Someone saved this content/);
    expect(await getSiteContent("pricing")).toEqual(editedPricing());
  });
});

describe("saveInfrastructureAction", () => {
  function infrastructureForm(content: unknown, version = 0) {
    const formData = new FormData();
    formData.set("content", JSON.stringify(content));
    formData.set("version", String(version));
    return formData;
  }

  const edited = { ...INFRASTRUCTURE_DEFAULT, inboxPriceCents: 300, workspacePriceCents: 3900 };

  it("saves, refreshes /pricing and the cold email service page, and the site then shows it", async () => {
    mockAdminRequestHeaders(headersMock);
    const result = await saveInfrastructureAction(infrastructureForm(edited));
    expect(result).toMatchObject({ ok: true, version: 1, values: edited });
    expect(updateTagMock).toHaveBeenCalledWith("site-content:infrastructure");
    expect(revalidatePathMock).toHaveBeenCalledWith("/pricing");
    expect(revalidatePathMock).toHaveBeenCalledWith("/services/cold-email-outreach");
    expect(await getSiteContent("infrastructure")).toEqual(edited);
  });

  it("rejects fractional cents and a zero inbox minimum, saving nothing", async () => {
    mockAdminRequestHeaders(headersMock);
    const result = await saveInfrastructureAction(
      infrastructureForm({ ...INFRASTRUCTURE_DEFAULT, inboxPriceCents: 2.5, inboxMinimum: 0 }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors).toEqual({ inboxPriceCents: "Use whole cents", inboxMinimum: "Enter 1 or more" });
    expect(await SiteContent.countDocuments()).toBe(0);
    expectNoRefresh();
  });

  it("refuses wrong credentials and cross-origin requests", async () => {
    mockAdminRequestHeaders(headersMock, { authorization: basicAuthHeader("qa-agency-admin", "wrong") });
    expect(await saveInfrastructureAction(infrastructureForm(edited))).toEqual({ ok: false, message: NOT_AUTHORIZED_MESSAGE });
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example" });
    expect(await saveInfrastructureAction(infrastructureForm(edited))).toEqual({ ok: false, message: ORIGIN_REJECTED_MESSAGE });
    expect(await SiteContent.countDocuments()).toBe(0);
  });
});
