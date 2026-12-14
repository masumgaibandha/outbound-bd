// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

// Static image imports resolve to bare strings under Vitest, which
// next/image rejects; same stand-in as the landing page tests.
vi.mock("next/image", () => ({
  default: ({ src, alt, className }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} className={className} />
  ),
}));

import HomePage from "@/app/(public)/page";
import {
  HOME_FINAL_CTA,
  HOME_HERO,
  HOME_HOW_IT_WORKS,
  homeHeroMetrics,
  HOME_PROOF_BAR,
  HOME_RESULTS,
  HOME_SERVICE_RESULTS,
  HOME_TESTIMONIALS,
  HOME_WHY_FAILS,
} from "@/components/public/home-copy";
import {
  FIVERR_PROFILE_URL,
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  UPWORK_PROFILE_URL,
} from "@/components/public/site-config";
import { testimonials } from "@/components/public/testimonials-data";
import { MANAGED_PLANS, getStartingMonthlyPriceLabel } from "@/lib/pricing-catalog";
import { FOUNDER_STATS_DEFAULT, yearsOfExperienceLabel } from "@/lib/site-content/founder-stats";

function section(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing section #${id}`);
  return el;
}

describe("homepage", () => {
  it("renders exactly the approved sections, in order", async () => {
    const { container } = render(await HomePage());
    const sections = Array.from(container.querySelectorAll(":scope > section"));

    expect(sections).toHaveLength(10);
    expect(within(sections[0] as HTMLElement).getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(sections.slice(1, 9).map((s) => s.id)).toEqual([
      "tools",
      "deliverability-check",
      "services",
      "why-cold-email-fails",
      "process",
      "results",
      "testimonials",
      "pricing",
    ]);
    expect(within(sections[9] as HTMLElement).getByRole("link", { name: STRATEGY_CALL_LABEL })).toBeInTheDocument();
  });

  it("links the free deliverability check from the hero, under the main buttons", async () => {
    render(await HomePage());
    const hero = document.querySelector("section") as HTMLElement;
    expect(within(hero).getByRole("link", { name: "Free deliverability check" })).toHaveAttribute(
      "href",
      "/tools/email-deliverability-checker",
    );
  });

  it("has a deliverability check form after the proof bar that GETs the checker with ?domain=", async () => {
    render(await HomePage());
    const check = section("deliverability-check");
    expect(within(check).getByRole("heading", { level: 2, name: "Is your domain ready to send?" })).toBeInTheDocument();
    expect(within(check).getByText("Check SPF, DKIM, DMARC and MX free in 10 seconds")).toBeInTheDocument();
    const form = within(check).getByTestId("home-deliverability-form");
    expect(form).toHaveAttribute("action", "/tools/email-deliverability-checker");
    expect(form).toHaveAttribute("method", "get");
    const input = within(check).getByLabelText("Your domain");
    expect(input).toHaveAttribute("name", "domain");
    expect(input).toBeRequired();
    expect(within(check).getByRole("button", { name: "Check my domain" })).toHaveAttribute("type", "submit");
  });

  it("alternates into dark Ink bands for Results, Testimonials and the final CTA", async () => {
    const { container } = render(await HomePage());
    const sections = Array.from(container.querySelectorAll(":scope > section"));
    const dark = sections.filter((s) => s.className.includes("bg-ink")).map((s) => s.id || "final-cta");
    expect(dark).toEqual(["results", "testimonials", "final-cta"]);
    for (const s of sections.filter((el) => el.className.includes("bg-ink"))) {
      expect(s.className).toContain("dot-grid");
    }
  });

  it("does not render the masterclass announcement banner", async () => {
    render(await HomePage());
    expect(screen.queryByRole("region", { name: "Masterclass announcement" })).not.toBeInTheDocument();
  });

  it("hero shows the approved copy in a solid Ink headline with no wash", async () => {
    render(await HomePage());
    const hero = document.querySelector("section") as HTMLElement;
    const scope = within(hero);
    expect(scope.getByText(HOME_HERO.eyebrow)).toBeInTheDocument();
    const h1 = scope.getByRole("heading", { level: 1 });
    expect(h1).toHaveTextContent("Cold email that reaches the inbox and books sales meetings.");
    expect(h1.children).toHaveLength(0);
    expect(scope.getByText(HOME_HERO.subtext)).toBeInTheDocument();
    const trustLine = scope.getByTestId("hero-trust-line");
    expect(trustLine).toHaveTextContent(
      `420+ projects completed · Top Rated on Upwork · 100% Job Success · Fiverr Level 2 Seller · 4.9★ · ${yearsOfExperienceLabel(FOUNDER_STATS_DEFAULT)} years in cold outreach`,
    );
    // Each item is one nowrap span, so "Fiverr Level 2 Seller" never splits across lines.
    const items = Array.from(trustLine.querySelectorAll("span.whitespace-nowrap"), (span) => span.textContent);
    expect(items).toHaveLength(5);
    expect(items[3]).toBe("Fiverr Level 2 Seller · 4.9★ ·");
    expect(hero.querySelector(".hero-wash")).toBeNull();
  });

  it("hero keeps the booking call primary and scrolls the secondary button to Results", async () => {
    render(await HomePage());
    const hero = document.querySelector("section") as HTMLElement;
    const scope = within(hero);
    expect(scope.getByRole("link", { name: STRATEGY_CALL_LABEL })).toHaveAttribute("href", STRATEGY_CALL_HREF);
    const seeResults = scope.getByRole("link", { name: "See results" });
    expect(seeResults).toHaveAttribute("href", "#results");
    expect(scope.queryByRole("link", { name: "Request a Proposal" })).not.toBeInTheDocument();

    const scrollIntoView = vi.fn();
    section("results").scrollIntoView = scrollIntoView;
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
    await userEvent.click(seeResults);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });

  it("hero has one photo with a caption and nothing on top of it, then one metrics strip", async () => {
    render(await HomePage());
    const hero = document.querySelector("section") as HTMLElement;
    const scope = within(hero);
    // One photo; the only other images are the small logos in the profile links.
    expect(hero.querySelectorAll("figure img")).toHaveLength(1);
    expect(hero.querySelectorAll("img:not(a img)")).toHaveLength(1);
    expect(scope.getByRole("img", { name: "Abdullah Al Masum, founder of Outbound BD" })).toBeInTheDocument();
    expect(hero.querySelector("figcaption")).toHaveTextContent("Abdullah Al Masum, Founder");
    expect(scope.queryByRole("list", { name: "Selected campaign results" })).not.toBeInTheDocument();
    expect(scope.queryByText(/Run personally by the founder/)).not.toBeInTheDocument();

    const strips = hero.querySelectorAll("dl");
    expect(strips).toHaveLength(1);
    expect(Array.from(hero.querySelectorAll("dl dd")).map((dd) => dd.textContent)).toEqual([
      "98.3%",
      "42",
      "420+",
      "22,000+",
    ]);
    expect(Array.from(hero.querySelectorAll("dl dt")).map((dt) => dt.textContent)).toEqual(
      homeHeroMetrics(FOUNDER_STATS_DEFAULT).map((metric) => metric.label),
    );
    expect(scope.getByRole("link", { name: /View verified Upwork profile/ })).toHaveAttribute("href", UPWORK_PROFILE_URL);
    const fiverr = scope.getByRole("link", { name: /View verified Fiverr profile/ });
    expect(fiverr).toHaveAttribute("href", FIVERR_PROFILE_URL);
    expect(fiverr).toHaveAttribute("target", "_blank");
    expect(fiverr).toHaveAttribute("rel", "noopener noreferrer");
    // Each proof link leads with its platform logo, 18px tall (Upwork's minimum).
    expect(scope.getByRole("link", { name: /View verified Upwork profile/ }).querySelector("img")).toHaveAttribute("src", "/logos/platforms/upwork-icon.svg");
    expect(fiverr.querySelector("img")?.className).toContain("h-[18px]");
  });

  it("proof bar shows each tool once to assistive tech, as a logo or a text wordmark, in a looping marquee", async () => {
    render(await HomePage());
    const bar = section("tools");
    const [visible, copy] = Array.from(bar.querySelectorAll(".animate-tools-marquee > ul"));
    expect(copy).toHaveAttribute("aria-hidden", "true");
    expect(visible).not.toHaveAttribute("aria-hidden");

    const scope = within(visible as HTMLElement);
    for (const tool of HOME_PROOF_BAR.tools) {
      if (tool.logo) {
        // Single-colour Ink version by default; the original colours sit behind it for hover.
        expect(scope.getByRole("img", { name: tool.name })).toHaveAttribute("src", tool.logo.mono);
      } else {
        expect(scope.getByText(tool.name)).toBeInTheDocument();
      }
    }
    // The duplicate copy is decorative: empty alt text throughout.
    for (const img of Array.from(copy!.querySelectorAll("img"))) {
      expect(img).toHaveAttribute("alt", "");
    }
    expect(bar.textContent).not.toMatch(/partner|endorse|certified|official/i);
  });

  it("proof bar badges use the site's own colours, with black or white platform logos only", async () => {
    render(await HomePage());
    const scope = within(section("tools"));
    const upwork = scope.getByRole("link", { name: /Top Rated on Upwork/ });
    expect(upwork).toHaveAttribute("href", UPWORK_PROFILE_URL);
    expect(upwork.className).toContain("bg-action");
    expect(upwork.className).toContain("hover:bg-action-hover");
    expect(upwork.className).toContain("text-white");
    // Upwork brand rule: white logo on the solid pill, 18px tall.
    const upworkLogo = upwork.querySelector("img");
    expect(upworkLogo).toHaveAttribute("src", "/logos/platforms/upwork-icon-white.svg");
    expect(upworkLogo?.className).toContain("h-[18px]");

    const fiverr = scope.getByRole("link", { name: /Fiverr/ });
    expect(fiverr).toHaveAttribute("href", FIVERR_PROFILE_URL);
    expect(fiverr).toHaveAttribute("target", "_blank");
    expect(fiverr).toHaveAttribute("rel", "noopener noreferrer");
    expect(fiverr.className).toContain("border-ink");
    expect(fiverr.className).toContain("hover:bg-ink");
    // Black logo at rest, swapped for the white one on hover.
    expect(Array.from(fiverr.querySelectorAll("img")).map((img) => img.getAttribute("src"))).toEqual([
      "/logos/platforms/fiverr-icon-black.svg",
      "/logos/platforms/fiverr-icon-white.svg",
    ]);
  });

  it("uses no platform green anywhere: no Upwork or Fiverr green colours or logo files", async () => {
    const { container } = render(await HomePage());
    expect(container.innerHTML).not.toMatch(/14A800|108A00|1dbf73/i);
    expect(container.querySelector("img[src*='upwork-com-logo'], img[src$='/fiverr-icon.svg']")).toBeNull();
  });

  it("service cards keep title, description and Learn more, plus one evidence-backed result line", async () => {
    render(await HomePage());
    const cards = within(section("services")).getAllByRole("link", { name: /Learn more/ });
    expect(cards).toHaveLength(4);
    for (const card of cards) {
      expect(card.querySelector("ul")).toBeNull();
    }
    for (const result of Object.values(HOME_SERVICE_RESULTS)) {
      expect(within(section("services")).getByText(result)).toBeInTheDocument();
    }
  });

  it("the old way vs our way section shows both columns, each with its four points", async () => {
    render(await HomePage());
    const scope = within(section("why-cold-email-fails"));
    expect(scope.getByRole("heading", { level: 2, name: HOME_WHY_FAILS.heading })).toBeInTheDocument();
    expect(scope.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      HOME_WHY_FAILS.oldWay.label,
      HOME_WHY_FAILS.ourWay.label,
    ]);
    const lists = scope.getAllByRole("list");
    expect(lists).toHaveLength(2);
    expect(within(lists[0]!).getAllByRole("listitem").map((li) => li.textContent)).toEqual([...HOME_WHY_FAILS.oldWay.items]);
    expect(within(lists[1]!).getAllByRole("listitem").map((li) => li.textContent)).toEqual([...HOME_WHY_FAILS.ourWay.items]);
  });

  it("how it works shows three steps after the comparison, then the booking button", async () => {
    render(await HomePage());
    const scope = within(section("process"));
    expect(scope.getByRole("heading", { level: 2, name: HOME_HOW_IT_WORKS.heading })).toBeInTheDocument();
    expect(scope.getAllByRole("heading", { level: 3 })).toHaveLength(3);
    for (const step of HOME_HOW_IT_WORKS.steps) {
      expect(scope.getByText(step.body)).toBeInTheDocument();
    }
    const cta = scope.getByRole("link", { name: STRATEGY_CALL_LABEL });
    expect(cta).toHaveAttribute("href", STRATEGY_CALL_HREF);
    expect(cta).toHaveAttribute("target", "_blank");
  });

  it("results render five designed cards, each with a screenshot link, and one footnote", async () => {
    render(await HomePage());
    const results = section("results");
    const scope = within(results);

    expect(results.querySelectorAll("article")).toHaveLength(5);
    // Designed cards, not raw screenshots.
    expect(results.querySelector("img")).toBeNull();
    expect(scope.getAllByRole("button", { name: HOME_RESULTS.viewScreenshotLabel })).toHaveLength(5);

    // The featured card links to its published case study.
    expect(scope.getByRole("link", { name: /Read the case study/ })).toHaveAttribute(
      "href",
      "/case-studies/us-sporting-goods-cold-email",
    );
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
    render(await HomePage());
    const buttons = within(section("results")).getAllByRole("button", { name: HOME_RESULTS.viewScreenshotLabel });

    await user.click(buttons[1]!);
    // The lightbox code is lazy-loaded on first open, so wait for it.
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("3,907 of 3,975 received test emails reached the inbox (98.29%) in one inbox placement test."),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("2 of 5")).toBeInTheDocument();
  });

  it("testimonials show three verified 5-star reviews in full, with source-based footers", async () => {
    render(await HomePage());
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
      // Platform logo on the dark card: always the white version, 18px tall.
      const logo = figure.querySelector("figcaption img");
      expect(logo).toHaveAttribute(
        "src",
        testimonial.source === "Upwork" ? "/logos/platforms/upwork-icon-white.svg" : "/logos/platforms/fiverr-icon-white.svg",
      );
      expect(logo?.className).toContain("h-[18px]");
      // Stars only where the source rating is recorded; all three shown here are 5.0.
      expect(testimonial.rating).toBe(5);
      expect(within(figure).getByRole("img", { name: "Rated 5 out of 5 stars" })).toBeInTheDocument();
      const caption = figure.querySelector("figcaption")!;
      expect(caption.className).toContain("mt-6");
      expect(caption.className).not.toMatch(/mt-auto/);
    });
    expect(within(scope).queryByText(/Verified client feedback from Abdullah Al Masum/)).not.toBeInTheDocument();
  });

  it("pricing is a concise overview whose starting price is read from the catalog", async () => {
    render(await HomePage());
    const pricing = section("pricing");
    const scope = within(pricing);
    expect(scope.getByTestId("home-pricing-starting")).toHaveTextContent(
      `Managed programs from ${getStartingMonthlyPriceLabel(MANAGED_PLANS)} a month`,
    );
    expect(scope.getByText("Domains, inboxes and sending tools included. No extra tool bills.")).toBeInTheDocument();
    expect(scope.queryByText(/not included/)).not.toBeInTheDocument();
    expect(scope.getByRole("link", { name: "See full pricing" })).toHaveAttribute("href", "/pricing");
    // The detailed plan cards stay on /pricing only.
    expect(scope.queryByText("Recommended")).not.toBeInTheDocument();
    expect(scope.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
  });

  it("final CTA is a single booking action under the new heading", async () => {
    const { container } = render(await HomePage());
    const cta = Array.from(container.querySelectorAll(":scope > section")).at(-1) as HTMLElement;
    const scope = within(cta);
    expect(scope.getByRole("heading", { level: 2, name: HOME_FINAL_CTA.heading })).toBeInTheDocument();
    expect(scope.getAllByRole("link")).toHaveLength(1);
    expect(scope.getByRole("link", { name: STRATEGY_CALL_LABEL })).toHaveAttribute("href", STRATEGY_CALL_HREF);
  });
});
