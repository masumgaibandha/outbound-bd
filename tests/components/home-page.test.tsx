// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

// Static image imports resolve to bare strings under Vitest, which
// next/image rejects; same stand-in as the landing page tests.
vi.mock("next/image", () => ({
  default: ({ src, alt }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} />
  ),
}));

import HomePage from "@/app/(public)/page";
import { founderStats } from "@/components/public/founder-stats";
import {
  HOME_FINAL_CTA,
  HOME_HERO_CHIPS,
  HOME_PROOF_BAR,
  HOME_RESULTS,
  HOME_SERVICE_RESULTS,
  HOME_TESTIMONIALS,
  HOME_WHY_FAILS,
} from "@/components/public/home-copy";
import {
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  UPWORK_PROFILE_URL,
} from "@/components/public/site-config";
import { testimonials } from "@/components/public/testimonials-data";
import { getStartingMonthlyPriceLabel } from "@/lib/pricing-catalog";

function section(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing section #${id}`);
  return el;
}

describe("homepage", () => {
  it("renders exactly the approved sections, in order", () => {
    const { container } = render(<HomePage />);
    const sections = Array.from(container.querySelectorAll(":scope > section"));

    expect(sections).toHaveLength(9);
    expect(within(sections[0] as HTMLElement).getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(sections.slice(1, 8).map((s) => s.id)).toEqual([
      "tools",
      "services",
      "why-cold-email-fails",
      "results",
      "process",
      "testimonials",
      "pricing",
    ]);
    expect(within(sections[8] as HTMLElement).getByRole("link", { name: STRATEGY_CALL_LABEL })).toBeInTheDocument();
  });

  it("alternates into dark Ink bands for Results, Testimonials and the final CTA", () => {
    const { container } = render(<HomePage />);
    const sections = Array.from(container.querySelectorAll(":scope > section"));
    const dark = sections.filter((s) => s.className.includes("bg-ink")).map((s) => s.id || "final-cta");
    expect(dark).toEqual(["results", "testimonials", "final-cta"]);
    for (const s of sections.filter((el) => el.className.includes("bg-ink"))) {
      expect(s.className).toContain("dot-grid");
    }
  });

  it("does not render the masterclass announcement banner", () => {
    render(<HomePage />);
    expect(screen.queryByRole("region", { name: "Masterclass announcement" })).not.toBeInTheDocument();
  });

  it("hero keeps the booking call primary and links the secondary button to /cold-email", () => {
    render(<HomePage />);
    const hero = document.querySelector("section") as HTMLElement;
    const scope = within(hero);
    expect(scope.getByRole("link", { name: STRATEGY_CALL_LABEL })).toHaveAttribute("href", STRATEGY_CALL_HREF);
    expect(scope.getByRole("link", { name: "See how it works" })).toHaveAttribute("href", "/cold-email");
    expect(scope.queryByRole("link", { name: "Request a Proposal" })).not.toBeInTheDocument();
  });

  it("hero shows the three result chips and the founder stats with an accent plus", () => {
    render(<HomePage />);
    const hero = document.querySelector("section") as HTMLElement;
    const chips = within(within(hero).getByRole("list", { name: "Selected campaign results" })).getAllByRole("listitem");
    expect(chips.map((chip) => chip.textContent)).toEqual(
      HOME_HERO_CHIPS.map((chip) => `${chip.value}${chip.label}`),
    );

    const stats = hero.querySelectorAll("dl dd");
    expect(Array.from(stats).map((dd) => dd.textContent)).toEqual(founderStats.map((stat) => stat.value));
    expect(within(hero).getByText("276")).toBeInTheDocument();
    // The "+" on 10+ and 22,000+ is a separate accent-colored span.
    expect(hero.querySelectorAll("dl dd span.text-action")).toHaveLength(2);
  });

  it("proof bar lists every tool as a text wordmark plus the Upwork and Fiverr badges", () => {
    render(<HomePage />);
    const scope = within(section("tools"));
    for (const tool of HOME_PROOF_BAR.tools) {
      expect(scope.getByText(tool)).toBeInTheDocument();
    }
    expect(section("tools").querySelector("img")).toBeNull();
    expect(scope.getByRole("link", { name: /Top Rated on Upwork/ })).toHaveAttribute("href", UPWORK_PROFILE_URL);
    expect(scope.getByText(HOME_PROOF_BAR.badges.fiverr)).toBeInTheDocument();
  });

  it("service cards keep title, description and Learn more, plus one evidence-backed result line", () => {
    render(<HomePage />);
    const cards = within(section("services")).getAllByRole("link", { name: /Learn more/ });
    expect(cards).toHaveLength(4);
    for (const card of cards) {
      expect(card.querySelector("ul")).toBeNull();
    }
    for (const result of Object.values(HOME_SERVICE_RESULTS)) {
      expect(within(section("services")).getByText(result)).toBeInTheDocument();
    }
  });

  it("the why cold email fails section covers all six points", () => {
    render(<HomePage />);
    const scope = within(section("why-cold-email-fails"));
    expect(scope.getByRole("heading", { level: 2, name: HOME_WHY_FAILS.heading })).toBeInTheDocument();
    expect(scope.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(
      HOME_WHY_FAILS.items.map((item) => item.title),
    );
  });

  it("results render five designed cards, each with a screenshot link, and one footnote", () => {
    render(<HomePage />);
    const results = section("results");
    const scope = within(results);

    expect(results.querySelectorAll("article")).toHaveLength(5);
    // Designed cards, not raw screenshots.
    expect(results.querySelector("img")).toBeNull();
    expect(scope.getAllByRole("button", { name: HOME_RESULTS.viewScreenshotLabel })).toHaveLength(5);

    // Hidden until the case-study page exists (HOME_RESULTS.featured.caseStudyPublished).
    expect(scope.queryByRole("link", { name: /Read the case study/ })).not.toBeInTheDocument();
    for (const value of ["42", "4,800", "115", "2.4%", "98.29%", "127,149", "140", "5.6K", "2.7%", "25"]) {
      expect(scope.getAllByText(value).length).toBeGreaterThan(0);
    }
    expect(scope.getByRole("table", { name: /Inbox placement by sender and recipient provider/ })).toBeInTheDocument();
    expect(scope.getAllByRole("row")).toHaveLength(7);

    // One footnote replaces the per-card caveats.
    expect(scope.getByText(HOME_RESULTS.footnote)).toBeInTheDocument();
    expect(scope.queryByText(/An exceptional individual result/)).not.toBeInTheDocument();
    expect(scope.queryByText(/Platform-assigned monetary value hidden/)).not.toBeInTheDocument();
  });

  it("'View original screenshot' opens the evidence lightbox on that card's source screenshot", async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    const buttons = within(section("results")).getAllByRole("button", { name: HOME_RESULTS.viewScreenshotLabel });

    await user.click(buttons[1]!);
    // The lightbox code is lazy-loaded on first open, so wait for it.
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/3,907 of the 3,975 received reached the inbox/)).toBeInTheDocument();
    expect(within(dialog).getByText("2 of 5")).toBeInTheDocument();
  });

  it("testimonials show three verified 5-star reviews in full, with source-based footers", () => {
    render(<HomePage />);
    const scope = section("testimonials");
    expect(within(scope).getByRole("heading", { level: 2, name: HOME_TESTIMONIALS.heading })).toBeInTheDocument();
    expect(within(scope).getByText(HOME_TESTIMONIALS.subtext)).toBeInTheDocument();

    const figures = Array.from(scope.querySelectorAll("figure"));
    expect(figures).toHaveLength(3);
    const shown = HOME_TESTIMONIALS.ids.map((id) => testimonials.find((t) => t.id === id)!);

    shown.forEach((testimonial, index) => {
      const figure = figures[index]!;
      // Full verbatim text, nothing clamping or hiding it.
      expect(within(figure).getByText(testimonial.quote)).toBeInTheDocument();
      expect(figure.outerHTML).not.toMatch(/line-clamp|overflow-hidden|max-h-|truncate/);
      expect(within(figure).getByText(`Verified ${testimonial.source} review`)).toBeInTheDocument();
      expect(within(figure).getByText(testimonial.context)).toBeInTheDocument();
      // Stars only where the source rating is recorded; all three shown here are 5.0.
      expect(testimonial.rating).toBe(5);
      expect(within(figure).getByRole("img", { name: "Rated 5 out of 5 stars" })).toBeInTheDocument();
      const caption = figure.querySelector("figcaption")!;
      expect(caption.className).toContain("mt-6");
      expect(caption.className).not.toMatch(/mt-auto/);
    });
    expect(within(scope).queryByText(/Verified client feedback from Abdullah Al Masum/)).not.toBeInTheDocument();
  });

  it("pricing is a concise overview whose starting price is read from the catalog", () => {
    render(<HomePage />);
    const pricing = section("pricing");
    const scope = within(pricing);
    expect(scope.getByTestId("home-pricing-starting")).toHaveTextContent(
      `Managed programs from ${getStartingMonthlyPriceLabel()} a month`,
    );
    expect(scope.getByText("Domains, inboxes and sending tools included. No extra tool bills.")).toBeInTheDocument();
    expect(scope.queryByText(/not included/)).not.toBeInTheDocument();
    expect(scope.getByRole("link", { name: "See full pricing" })).toHaveAttribute("href", "/pricing");
    // The detailed plan cards stay on /pricing only.
    expect(scope.queryByText("Recommended")).not.toBeInTheDocument();
    expect(scope.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
  });

  it("final CTA is a single booking action under the new heading", () => {
    const { container } = render(<HomePage />);
    const cta = Array.from(container.querySelectorAll(":scope > section")).at(-1) as HTMLElement;
    const scope = within(cta);
    expect(scope.getByRole("heading", { level: 2, name: HOME_FINAL_CTA.heading })).toBeInTheDocument();
    expect(scope.getAllByRole("link")).toHaveLength(1);
    expect(scope.getByRole("link", { name: STRATEGY_CALL_LABEL })).toHaveAttribute("href", STRATEGY_CALL_HREF);
  });
});
