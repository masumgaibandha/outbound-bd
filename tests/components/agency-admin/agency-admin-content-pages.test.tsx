// @vitest-environment jsdom
// Must be the first import — points MONGODB_URI at an isolated in-memory
// instance. Auth is enforced by the shared `/admin` layout.
import { mongod } from "../../helpers/mongodb-memory-server";

import { render, screen, within } from "@testing-library/react";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Every admin page checks the session first (requireAdminPage); that check has its own tests.
vi.mock("@/lib/agency-admin/page-guard", () => ({
  requireAdminPage: async () => ({ actor: "Masum", sessionId: "64b000000000000000000001" }),
}));

// The editor imports the Server Actions module, which imports next/cache.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn(), unstable_cache: vi.fn() }));

import FounderStatsContentPage from "@/app/admin/(panel)/content/founder-stats/page";
import InfrastructureContentPage from "@/app/admin/(panel)/content/infrastructure/page";
import AdminContentPage from "@/app/admin/(panel)/content/page";
import PricingContentPage from "@/app/admin/(panel)/content/pricing/page";
import TestimonialsContentPage from "@/app/admin/(panel)/content/testimonials/page";
import { SiteContent } from "@/lib/models/site-content";
import { connectToDatabase } from "@/lib/mongoose";
import { FOUNDER_STATS_DEFAULT } from "@/lib/site-content/founder-stats";

const EDITED = { ...FOUNDER_STATS_DEFAULT, upworkJobs: 301, upworkJobSuccess: "99%" };

beforeAll(async () => {
  await connectToDatabase();
  await SiteContent.init();
});

afterEach(async () => {
  await SiteContent.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("/admin/content", () => {
  it("lists the founder stats block as Default when nothing is saved", async () => {
    render(await AdminContentPage());
    const item = screen.getByRole("link", { name: "Founder stats" }).closest("li")!;
    expect(within(item).getByRole("link", { name: "Founder stats" }).getAttribute("href")).toBe("/admin/content/founder-stats");
    expect(within(item).getByText("Default")).toBeInTheDocument();
    expect(within(item).queryByText(/Last saved/)).not.toBeInTheDocument();
  });

  it("marks a saved block as Edited with its save time", async () => {
    await SiteContent.create({ key: "founder-stats", data: EDITED, version: 3 });
    render(await AdminContentPage());
    expect(screen.getByText("Edited")).toBeInTheDocument();
    expect(screen.getByText(/Last saved/)).toBeInTheDocument();
  });

  it("lists every block with its own edit link and status", async () => {
    await SiteContent.create({ key: "pricing", data: (await import("@/lib/site-content/pricing")).PRICING_DEFAULT, version: 1 });
    render(await AdminContentPage());
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => within(item).getAllByRole("link")[0].textContent)).toEqual([
      "Founder stats",
      "Testimonials",
      "Pricing",
      "Cold email infrastructure",
    ]);
    for (const [index, key] of ["founder-stats", "testimonials", "pricing", "infrastructure"].entries()) {
      expect(within(items[index]).getByRole("link", { name: "Edit" })).toHaveAttribute("href", `/admin/content/${key}`);
    }
    expect(within(items[0]).getByText("Default")).toBeInTheDocument();
    expect(within(items[1]).getByText("Default")).toBeInTheDocument();
    expect(within(items[2]).getByText("Edited")).toBeInTheDocument();
    expect(within(items[3]).getByText("Default")).toBeInTheDocument();
    expect(screen.getByText(/only added[ ]+or removed in code/)).toBeInTheDocument();
  });

  it("flags saved values that no longer pass validation", async () => {
    await SiteContent.create({ key: "founder-stats", data: { upworkJobs: "lots" }, version: 2 });
    render(await AdminContentPage());
    expect(screen.getByText("Saved values invalid")).toBeInTheDocument();
  });
});

describe("/admin/content/founder-stats", () => {
  it("shows the defaults, version 0, and no Reset when nothing is saved", async () => {
    render(await FounderStatsContentPage());
    expect(screen.getByLabelText("Upwork jobs")).toHaveValue(String(FOUNDER_STATS_DEFAULT.upworkJobs));
    expect(screen.getByLabelText("Upwork Job Success")).toHaveValue(FOUNDER_STATS_DEFAULT.upworkJobSuccess);
    expect(document.querySelector('input[name="version"]')).toHaveValue("0");
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeDisabled();
    expect(screen.getByText("Showing defaults")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "/" })).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: "/masterclass/lead-generation-cold-email" })).toBeInTheDocument();
  });

  it("loads the saved values and version, with the default shown as a hint", async () => {
    await SiteContent.create({ key: "founder-stats", data: EDITED, version: 4 });
    render(await FounderStatsContentPage());
    expect(screen.getByLabelText("Upwork jobs")).toHaveValue("301");
    expect(screen.getByText(/Default: 245/)).toBeInTheDocument();
    expect(document.querySelector('input[name="version"]')).toHaveValue("4");
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeEnabled();
    expect(screen.getByText("Saved version 4")).toBeInTheDocument();
    expect(screen.getByText(/470\+ projects completed · Top Rated on Upwork · 99% Job Success/)).toBeInTheDocument();
  });

  it("warns when the saved values are invalid and edits from the defaults at that version", async () => {
    await SiteContent.create({ key: "founder-stats", data: { upworkJobs: "lots" }, version: 2 });
    render(await FounderStatsContentPage());
    expect(screen.getByRole("alert")).toHaveTextContent(/no longer pass validation/);
    expect(screen.getByLabelText("Upwork jobs")).toHaveValue(String(FOUNDER_STATS_DEFAULT.upworkJobs));
    expect(document.querySelector('input[name="version"]')).toHaveValue("2");
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeEnabled();
  });
});

describe("/admin/content/testimonials", () => {
  it("lists every testimonial with the code's featured placements", async () => {
    render(await TestimonialsContentPage());
    expect(screen.getByRole("heading", { level: 1, name: "Testimonials" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem", { name: /^Testimonial [0-9]+$/ })).toHaveLength(9);
    expect(screen.getAllByText("Featured: Home and founder page")).toHaveLength(3);
    expect(screen.getAllByText("Featured: /agencies")).toHaveLength(2);
    expect(screen.getByText("Showing defaults")).toBeInTheDocument();
  });

  it("loads a saved, reordered list at its version", async () => {
    const items = [...(await import("@/lib/site-content/testimonials")).TESTIMONIALS_DEFAULT.items].reverse();
    await SiteContent.create({ key: "testimonials", data: { items }, version: 5 });
    render(await TestimonialsContentPage());
    expect(within(screen.getByRole("listitem", { name: "Testimonial 1" })).getByText(items[0].id)).toBeInTheDocument();
    expect(screen.getByText("Saved version 5")).toBeInTheDocument();
  });
});

describe("/admin/content/pricing", () => {
  it("shows the fixed plans with their prices in dollars, and notes the comparison table is not edited here", async () => {
    render(await PricingContentPage());
    expect(screen.getByRole("heading", { level: 1, name: "Pricing" })).toBeInTheDocument();
    expect(screen.getAllByRole("group", { name: /^Plan / })).toHaveLength(3);
    expect(within(screen.getByRole("group", { name: "Plan scale" })).getByLabelText("Monthly price ($)")).toHaveValue("2000");
    expect(screen.getByText(/comparison table on .pricing/)).toBeInTheDocument();
  });

  it("loads saved prices at their version", async () => {
    const { PRICING_DEFAULT } = await import("@/lib/site-content/pricing");
    const data = structuredClone(PRICING_DEFAULT);
    data.plans[0].monthlyPriceCents = 45_050;
    await SiteContent.create({ key: "pricing", data, version: 7 });
    render(await PricingContentPage());
    expect(within(screen.getByRole("group", { name: "Plan launch" })).getByLabelText("Monthly price ($)")).toHaveValue("450.50");
    expect(screen.getByText("Saved version 7")).toBeInTheDocument();
  });
});

describe("/admin/content/infrastructure", () => {
  it("shows prices in dollars and the live example", async () => {
    render(await InfrastructureContentPage());
    expect(screen.getByRole("heading", { level: 1, name: "Cold email infrastructure" })).toBeInTheDocument();
    expect(screen.getByLabelText("Inbox price ($ per inbox per month)")).toHaveValue("2.50");
    expect(screen.getByLabelText("Sending workspace ($ per month)")).toHaveValue("29");
    expect(screen.getByLabelText("Active leads per workspace")).toHaveValue("5000");
    expect(screen.getByTestId("infrastructure-example")).toHaveTextContent("10 inboxes + workspace = $54/month, plus domains");
  });
});
