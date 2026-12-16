// Must be the first import: points MONGODB_URI at an isolated in-memory
// instance before anything that imports mongoose.ts.
import { mongod } from "../helpers/mongodb-memory-server";

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * The admin must never be wider than the screen. Each page below is
 * rendered inside the real `/admin` shell with seeded data (an in-memory
 * database, no network), styled with the real Tailwind build of
 * `globals.css`, and loaded in headless Chromium at a 360px phone and a
 * 1280px desktop. The page must not scroll sideways, the logo, the page
 * title and "+ New" must sit fully on screen, and the page header's
 * actions must stay inside the page's 16px side padding. Text is set in
 * Verdana, wider than Poppins, so a fit here holds with the real font.
 *
 * Needs Playwright's Chromium (`npx playwright install chromium`); without
 * it the suite is skipped rather than failed. Set ADMIN_VIEWPORT_SHOTS to a
 * folder to also save a full-page screenshot of each page at each width.
 */

const routeState = vi.hoisted(() => ({ pathname: "/admin" }));

vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/navigation")>();
  return {
    ...actual,
    usePathname: () => routeState.pathname,
    useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {}, back: () => {} }),
    useSearchParams: () => new URLSearchParams(),
  };
});
vi.mock("next/headers", async () => (await import("../helpers/admin-viewport-fakes")).fakeNextHeaders());
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);
vi.mock("@/lib/agency-admin/page-guard", () => ({
  requireAdminPage: async () => ({ actor: "Masum", sessionId: "64b000000000000000000001" }),
}));
vi.mock("next/cache", () => ({
  revalidatePath: () => {},
  revalidateTag: () => {},
  updateTag: () => {},
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock("@/components/public/logo", async () => (await import("../helpers/admin-viewport-fakes")).fakeLogoModule());

import { chromium, type Browser } from "playwright";

import AgencyAdminLayout from "@/app/admin/(panel)/layout";
import { connectToDatabase } from "@/lib/mongoose";
import { Client } from "@/lib/models/client";
import { Inquiry } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { Payment } from "@/lib/models/payment";
import { BlogPost } from "@/lib/models/blog-post";
import { PAYMENT_METHOD_VALUES, PAYMENT_TYPE_VALUES } from "@/lib/agency-admin/payments-validation";

const projectRoot = path.resolve(__dirname, "../..");
const chromiumAvailable = (() => {
  try {
    return existsSync(chromium.executablePath());
  } catch {
    return false;
  }
})();

type PageModule = { default: (props: never) => Promise<ReactNode> | ReactNode };
interface AdminRoute {
  path: string;
  load: () => Promise<PageModule>;
  props?: () => Record<string, unknown>;
}

const ids = { lead: "", wonLead: "", client: "", post: "" };
const params = (id: () => string) => () => ({ params: Promise.resolve({ id: id() }) });
const search = (query: Record<string, string> = {}) => () => ({ searchParams: Promise.resolve(query) });

const ROUTES: AdminRoute[] = [
  { path: "/admin", load: () => import("@/app/admin/(panel)/page"), props: search() },
  { path: "/admin/leads", load: () => import("@/app/admin/(panel)/leads/page"), props: search() },
  { path: "/admin/leads/board", load: () => import("@/app/admin/(panel)/leads/board/page"), props: search() },
  { path: "/admin/leads/new", load: () => import("@/app/admin/(panel)/leads/new/page"), props: search() },
  { path: "/admin/leads/import", load: () => import("@/app/admin/(panel)/leads/import/page"), props: search() },
  { path: "/admin/leads/[id]", load: () => import("@/app/admin/(panel)/leads/[id]/page"), props: params(() => ids.lead) },
  { path: "/admin/leads/[won]", load: () => import("@/app/admin/(panel)/leads/[id]/page"), props: params(() => ids.wonLead) },
  { path: "/admin/follow-ups", load: () => import("@/app/admin/(panel)/follow-ups/page"), props: search() },
  { path: "/admin/inbox-orders", load: () => import("@/app/admin/(panel)/inbox-orders/page"), props: search() },
  { path: "/admin/free-tools", load: () => import("@/app/admin/(panel)/free-tools/page"), props: search() },
  { path: "/admin/clients", load: () => import("@/app/admin/(panel)/clients/page"), props: search() },
  { path: "/admin/clients/new", load: () => import("@/app/admin/(panel)/clients/new/page"), props: search() },
  { path: "/admin/clients/[id]", load: () => import("@/app/admin/(panel)/clients/[id]/page"), props: params(() => ids.client) },
  { path: "/admin/payments", load: () => import("@/app/admin/(panel)/payments/page"), props: search() },
  { path: "/admin/payments/new", load: () => import("@/app/admin/(panel)/payments/new/page"), props: search({ client: "" }) },
  {
    path: "/admin/payments/new?client",
    load: () => import("@/app/admin/(panel)/payments/new/page"),
    props: () => ({ searchParams: Promise.resolve({ client: ids.client }) }),
  },
  { path: "/admin/reports", load: () => import("@/app/admin/(panel)/reports/page"), props: search() },
  { path: "/admin/content", load: () => import("@/app/admin/(panel)/content/page"), props: search() },
  { path: "/admin/content/founder-stats", load: () => import("@/app/admin/(panel)/content/founder-stats/page"), props: search() },
  { path: "/admin/content/testimonials", load: () => import("@/app/admin/(panel)/content/testimonials/page"), props: search() },
  { path: "/admin/content/pricing", load: () => import("@/app/admin/(panel)/content/pricing/page"), props: search() },
  { path: "/admin/content/infrastructure", load: () => import("@/app/admin/(panel)/content/infrastructure/page"), props: search() },
  { path: "/admin/blog", load: () => import("@/app/admin/(panel)/blog/page"), props: search() },
  { path: "/admin/blog/new", load: () => import("@/app/admin/(panel)/blog/new/page"), props: search() },
  {
    path: "/admin/blog/[id]",
    load: () => import("@/app/admin/(panel)/blog/[id]/page"),
    props: () => ({ params: Promise.resolve({ id: ids.post }), searchParams: Promise.resolve({}) }),
  },
  { path: "/admin/blog/[id]/preview", load: () => import("@/app/admin/(panel)/blog/[id]/preview/page"), props: params(() => ids.post) },
  { path: "/admin/account", load: () => import("@/app/admin/(panel)/account/page"), props: search() },
];

const VIEWPORTS = [
  { name: "phone", width: 360, height: 780, isMobile: true },
  { name: "desktop", width: 1280, height: 900, isMobile: false },
] as const;

/** Wider than Poppins and Playfair, so text that fits here fits with the real fonts. */
const FONT_STAND_INS = `:root { --font-poppins: Verdana, "DejaVu Sans", sans-serif; --font-playfair: Georgia, "DejaVu Serif", serif; }`;

let css = "";
let browser: Browser | undefined;

async function compileCss(): Promise<string> {
  const { default: postcss } = await import("postcss");
  const { default: tailwind } = await import("@tailwindcss/postcss");
  const from = path.join(projectRoot, "src/app/globals.css");
  const result = await postcss([tailwind({ base: projectRoot })]).process(readFileSync(from, "utf8"), { from });
  return result.css;
}

async function seed() {
  await connectToDatabase();
  const lead = await Inquiry.create({
    source: "contact",
    channel: "website-form",
    name: "Bartholomew Featherstonehaugh-Montgomery",
    email: "bartholomew.featherstonehaugh-montgomery@an-unusually-long-company-domain.example.com",
    company: "Featherstonehaugh Montgomery International Holdings",
    website: "https://www.an-unusually-long-company-domain.example.com/landing/with/a/very/long/path",
    budgetRange: "2k-plus",
    privacyConsent: true,
    status: "REPLIED",
    tags: ["mailbox-order"],
    nextFollowUpAt: new Date("2026-12-01T00:00:00Z"),
  });
  ids.lead = String(lead._id);
  await LeadActivity.create([
    { leadId: lead._id, type: "note", actor: "Masum", text: "Called them. They want 3,000 leads a month across two markets." },
    { leadId: lead._id, type: "status", actor: "Masum", fromStatus: "NEW", toStatus: "REPLIED" },
  ]);
  const won = await Inquiry.create({
    source: "contact",
    name: "Winona Ryder",
    email: "winona@example.com",
    privacyConsent: true,
    status: "WON",
  });
  ids.wonLead = String(won._id);
  for (let index = 0; index < 4; index += 1) {
    await Inquiry.create({
      source: "contact",
      name: `Lead number ${index}`,
      email: `lead${index}@example.com`,
      privacyConsent: true,
      status: "NEW",
    });
  }
  const client = await Client.create({
    name: "Alexandra Constantinople",
    company: "Constantinople Logistics and Freight Forwarding",
    email: "alexandra.constantinople@constantinople-logistics.example.com",
    website: "https://constantinople-logistics.example.com",
    plan: "LAUNCH",
    monthlyAmountCents: 249900,
    currency: "USD",
    billingDayOfMonth: 15,
    startDate: new Date("2026-09-01"),
    status: "ACTIVE",
    notes: [{ text: "Prefers invoices on the 10th.", createdAt: new Date("2026-10-01") }],
  });
  ids.client = String(client._id);
  const post = await BlogPost.create({
    title: "How we book 20 meetings a month with cold email",
    slug: "how-we-book-20-meetings",
    summary: "The exact sequence, list and follow-up rhythm.",
    categorySlug: "cold-email",
    status: "DRAFT",
    publishedAt: new Date("2026-12-01"),
    body: "## The list\n\nStart with a list you trust.",
  });
  ids.post = String(post._id);
  await Payment.create({
    clientId: client._id,
    amountCents: 249900,
    currency: "USD",
    paidAt: new Date("2026-11-15"),
    method: PAYMENT_METHOD_VALUES[0],
    type: PAYMENT_TYPE_VALUES[0],
  });
}

async function render(route: AdminRoute): Promise<string> {
  routeState.pathname = route.path.replace(/\[[^\]]*\]/g, "x").replace(/\?.*/, "");
  const { default: Page } = await route.load();
  const page = await Page((route.props?.() ?? {}) as never);
  const shell = await AgencyAdminLayout({ children: page });
  return renderToStaticMarkup(shell);
}

/** Runs in the page: what is wider than the screen, and what key parts are off it. */
function measure() {
  const width = document.documentElement.clientWidth;
  const offenders: string[] = [];
  for (const element of Array.from(document.querySelectorAll<HTMLElement>("body *"))) {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    if (box.right <= width + 0.5 && box.left >= -0.5) continue;
    // Inside its own scroller (a wide table, the view tabs) is fine.
    let parent = element.parentElement;
    let scrolled = false;
    while (parent && parent !== document.body) {
      const style = getComputedStyle(parent);
      const overflow = style.overflowX;
      // A fixed bar is as wide as the viewport, which a wide page stretches: not a culprit itself.
      if (overflow === "auto" || overflow === "scroll" || overflow === "hidden" || overflow === "clip" || style.position === "fixed") {
        scrolled = true;
        break;
      }
      parent = parent.parentElement;
    }
    if (scrolled || getComputedStyle(element).position === "fixed") continue;
    const label = `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}.${String(element.className).slice(0, 80)}`;
    offenders.push(`${label} [${Math.round(box.left)}, ${Math.round(box.right)}]`);
  }
  const onScreen = (selector: string) => {
    const element = document.querySelector(selector);
    if (!element) return true;
    const box = element.getBoundingClientRect();
    return box.left >= 0 && box.right <= width;
  };
  // When the page is wider but no single culprit stands out (it hides in a
  // clipped box), name the elements reaching furthest right instead.
  if (offenders.length === 0 && document.documentElement.scrollWidth > width) {
    const widest = Array.from(document.querySelectorAll<HTMLElement>("main *"))
      .map((element) => ({ element, right: element.getBoundingClientRect().right }))
      .sort((a, b) => b.right - a.right)
      .slice(0, 6);
    for (const { element, right } of widest) {
      offenders.push(`widest: ${element.tagName.toLowerCase()}.${String(element.className).slice(0, 80)} [right ${Math.round(right)}]`);
    }
  }
  return {
    width,
    scrollWidth: document.documentElement.scrollWidth,
    offenders: offenders.slice(0, 8),
    keyPartsOnScreen: {
      logo: onScreen("[data-admin-shell] img"),
      title: onScreen("main h1"),
      newMenu: onScreen("[data-testid=new-menu-button]"),
    },
    headerActionsOutsidePadding: Array.from(document.querySelectorAll<HTMLElement>("main > header :is(a, button)"))
      .filter((element) => element.getClientRects().length > 0)
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.left < 15.5 || box.right > width - 15.5;
      })
      .map((element) => element.textContent?.trim() || element.getAttribute("aria-label") || element.tagName),
  };
}

describe.skipIf(!chromiumAvailable)("/admin fits the screen", () => {
  beforeAll(async () => {
    [css] = await Promise.all([compileCss(), seed()]);
    browser = await chromium.launch();
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    await mongoose.disconnect();
    await mongod.stop();
  });

  it.each(ROUTES.map((route) => [route.path, route] as const))(
    "%s has no sideways scroll at 360px and 1280px",
    async (_path, route) => {
      const markup = await render(route);
      const html = `<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><style>${FONT_STAND_INS}</style></head><body>${markup}</body></html>`;
      for (const viewport of VIEWPORTS) {
        const context = await browser!.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          isMobile: viewport.isMobile,
          hasTouch: viewport.isMobile,
        });
        const page = await context.newPage();
        await page.setContent(html, { waitUntil: "load" });
        const result = await page.evaluate(measure);
        const shots = process.env.ADMIN_VIEWPORT_SHOTS;
        if (shots) {
          const name = route.path.replace(/^\/admin\/?/, "").replace(/[^a-z0-9]+/gi, "-") || "today";
          await page.screenshot({ path: path.join(shots, `${name}-${viewport.width}.png`), fullPage: true });
          writeFileSync(path.join(shots, `${name}.html`), html);
        }
        await context.close();
        // A desktop scrollbar takes its width from the layout: compare with what is left.
        expect({ viewport: viewport.name, ...result, scrollWidth: Math.max(result.scrollWidth, result.width) }).toEqual({
          viewport: viewport.name,
          width: result.width,
          scrollWidth: result.width,
          offenders: [],
          keyPartsOnScreen: { logo: true, title: true, newMenu: true },
          headerActionsOutsidePadding: [],
        });
      }
    },
    60_000,
  );
});

