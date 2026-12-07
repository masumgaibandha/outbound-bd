// @vitest-environment jsdom
import "../helpers/test-public-env";

import { cleanup, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

// Static image imports resolve to bare strings under Vitest, which
// next/image rejects; same stand-in as the other page tests.
vi.mock("next/image", () => ({
  default: ({ src, alt }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} />
  ),
}));

import ServicePage, { generateMetadata, generateStaticParams } from "@/app/(public)/services/[slug]/page";
import ServicesIndexPage from "@/app/(public)/services/page";
import { US_SPORTING_GOODS_CASE_STUDY as CASE_STUDY } from "@/components/public/case-studies-data";
import { RESULT_CARDS } from "@/components/public/result-cards-data";
import { SERVICES } from "@/components/public/services-data";
import { SiteFooter } from "@/components/public/site-footer";
import { NAV_ITEMS, STRATEGY_CALL_HREF, STRATEGY_CALL_LABEL } from "@/components/public/site-config";

async function renderService(slug: string) {
  render(await ServicePage({ params: Promise.resolve({ slug }) }));
}

function section(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing section #${id}`);
  return element;
}

describe("/services index", () => {
  it("renders one card per service, LinkedIn Outreach included, each with a result line and link", () => {
    render(<ServicesIndexPage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: /Learn more/ });
    expect(links).toHaveLength(5);
    for (const service of SERVICES) {
      const card = links.find((link) => link.getAttribute("href") === `/services/${service.slug}`);
      expect(card).toBeDefined();
      expect(within(card!).getByText(service.resultLine)).toBeInTheDocument();
      expect(within(card!).getByRole("heading", { name: service.navLabel })).toBeInTheDocument();
    }
  });
});

describe("LinkedIn Outreach in navigation", () => {
  it("appears in the header Services menu and the footer", () => {
    const menu = NAV_ITEMS.find((item) => item.type === "dropdown" && item.label === "Services");
    expect(menu?.type === "dropdown" ? menu.items : []).toContainEqual({
      href: "/services/linkedin-outreach",
      label: "LinkedIn Outreach",
    });
    render(<SiteFooter />);
    expect(screen.getByRole("link", { name: "LinkedIn Outreach" })).toHaveAttribute(
      "href",
      "/services/linkedin-outreach",
    );
  });
});

describe("/services/[slug]", () => {
  it("links the free deliverability checker from the Email Deliverability page only", async () => {
    await renderService("email-deliverability");
    const card = screen.getByTestId("deliverability-checker-card");
    expect(within(card).getByRole("link", { name: /Check my domain/ })).toHaveAttribute(
      "href",
      "/tools/email-deliverability-checker",
    );
    cleanup();
    await renderService("cold-email-outreach");
    expect(screen.queryByTestId("deliverability-checker-card")).not.toBeInTheDocument();
  });

  it("statically generates every service, LinkedIn Outreach included", () => {
    expect(generateStaticParams()).toContainEqual({ slug: "linkedin-outreach" });
    expect(generateStaticParams()).toHaveLength(SERVICES.length);
  });

  it.each(SERVICES.map((service) => [service.slug, service] as const))(
    "%s has the shared structure",
    async (slug, service) => {
      await renderService(slug);
      expect(screen.getByRole("heading", { level: 1, name: service.navLabel })).toBeInTheDocument();
      expect(screen.getByText(service.promise)).toBeInTheDocument();
      expect(screen.getAllByRole("link", { name: STRATEGY_CALL_LABEL })[0]).toHaveAttribute(
        "href",
        STRATEGY_CALL_HREF,
      );
      for (const name of ["The problem", "What's included", "How it works"]) {
        expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
      }
      expect(service.problems).toHaveLength(3);
      expect(service.process.length).toBeGreaterThanOrEqual(3);
      expect(service.process.length).toBeLessThanOrEqual(4);
      expect(screen.getByRole("link", { name: "See pricing" })).toHaveAttribute("href", "/pricing");
      expect(section("proof").className).toContain("bg-ink");
    },
  );

  it("cold email and lead generation show the case study card", async () => {
    for (const slug of ["cold-email-outreach", "lead-generation"]) {
      await renderService(slug);
      expect(within(section("proof")).getByRole("link", { name: CASE_STUDY.hero.heading })).toHaveAttribute(
        "href",
        CASE_STUDY.href,
      );
      document.body.innerHTML = "";
    }
  });

  it("infrastructure and deliverability show the inbox placement and warm-up cards", async () => {
    for (const slug of ["email-infrastructure", "email-deliverability"]) {
      await renderService(slug);
      const proof = within(section("proof"));
      expect(proof.getByText(RESULT_CARDS.inboxPlacement.value)).toBeInTheDocument();
      expect(proof.getByText("Warm-up emails, all landing in the inbox")).toBeInTheDocument();
      document.body.innerHTML = "";
    }
  });

  it("email services say they're included in every plan from the lowest plan price", async () => {
    await renderService("email-infrastructure");
    expect(screen.getByText("Included in every managed plan from $500 a month.")).toBeInTheDocument();
  });

  describe("linkedin-outreach", () => {
    it("has its own canonical and the requested promise", async () => {
      const metadata = await generateMetadata({ params: Promise.resolve({ slug: "linkedin-outreach" }) });
      expect(metadata.alternates?.canonical).toBe("/services/linkedin-outreach");
      await renderService("linkedin-outreach");
      expect(screen.getByText("Hand-written LinkedIn outreach that starts real conversations.")).toBeInTheDocument();
    });

    it("lists what's included and the tools", async () => {
      await renderService("linkedin-outreach");
      for (const item of [
        "Profile review",
        "Targeted Sales Navigator lists",
        "Personal connection notes",
        "Follow-ups",
        "Reply handling",
        "Weekly report",
      ]) {
        expect(screen.getByRole("heading", { level: 3, name: item })).toBeInTheDocument();
      }
      const tools = screen.getByRole("list", { name: "Tools" });
      expect(within(tools).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
        "HeyReach",
        "Aimfox",
        "Flow AI",
      ]);
      expect(screen.getByText("Or fully manual when account safety matters most.")).toBeInTheDocument();
    });

    it("proves it with the case study's LinkedIn numbers and links to the case study", async () => {
      await renderService("linkedin-outreach");
      const proof = within(section("proof"));
      for (const value of ["709", "167", "(24%)", "29"]) {
        expect(proof.getByText(value)).toBeInTheDocument();
      }
      expect(proof.getByRole("link", { name: CASE_STUDY.readLabel })).toHaveAttribute("href", CASE_STUDY.href);
    });

    it("prices it from the plans that actually include LinkedIn, not the $500 Launch plan", async () => {
      await renderService("linkedin-outreach");
      expect(screen.getByText("Included in the Growth and Scale plans from $1,000 a month.")).toBeInTheDocument();
    });
  });
});
