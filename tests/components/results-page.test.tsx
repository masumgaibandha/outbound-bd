// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

// Static image imports resolve to bare strings under Vitest, which
// next/image rejects; same stand-in as the home page tests.
vi.mock("next/image", () => ({
  default: ({ src, alt }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} />
  ),
}));

import ResultsPage from "@/app/(public)/results/page";
import { campaignEvidence } from "@/components/public/campaign-evidence-data";
import { CASE_STUDIES } from "@/components/public/case-studies-data";
import { RESULTS_FOOTNOTE, VIEW_SCREENSHOT_LABEL } from "@/components/public/result-cards-data";
import { STRATEGY_CALL_HREF, STRATEGY_CALL_LABEL } from "@/components/public/site-config";
import { testimonials } from "@/components/public/testimonials-data";

function section(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing section #${id}`);
  return el;
}

describe("/results page", () => {
  it("has a plain hero with the approved heading and subtext", async () => {
    render(await ResultsPage());
    const hero = screen.getByRole("heading", { level: 1, name: "Real results from real campaigns" });
    expect(hero.closest("section")).not.toHaveClass("hero-wash");
    expect(
      screen.getByText("Numbers rebuilt from the original platform screenshots. Client names stay private."),
    ).toBeInTheDocument();
  });

  it("renders sections in order: case study, evidence, testimonials, feature your results, final CTA", async () => {
    const { container } = render(await ResultsPage());
    const ids = Array.from(container.querySelectorAll(":scope > section[id]")).map((s) => s.id);
    expect(ids).toEqual(["case-studies", "evidence", "testimonials", "feature-your-results"]);
    const sections = container.querySelectorAll(":scope > section");
    const finalCta = sections[sections.length - 1] as HTMLElement;
    expect(finalCta).toHaveClass("bg-ink");
    expect(within(finalCta).getAllByRole("link")).toHaveLength(1);
    expect(within(finalCta).getByRole("link", { name: STRATEGY_CALL_LABEL })).toHaveAttribute(
      "href",
      STRATEGY_CALL_HREF,
    );
  });

  it("features the published case study first, never the old placeholder section", async () => {
    render(await ResultsPage());
    expect(screen.queryByText("Added as engagements complete")).not.toBeInTheDocument();
    expect(screen.queryByText("Placeholder")).not.toBeInTheDocument();
    expect(screen.queryByText("N/A")).not.toBeInTheDocument();

    const caseStudies = section("case-studies");
    for (const caseStudy of CASE_STUDIES) {
      expect(within(caseStudies).getByRole("link", { name: caseStudy.hero.heading })).toHaveAttribute(
        "href",
        caseStudy.href,
      );
      expect(within(caseStudies).getByRole("img", { name: caseStudy.thumbnailAlt })).toHaveAttribute(
        "src",
        expect.stringContaining("case-study-thumbnail"),
      );
    }
  });

  it("evidence is a dark band of designed cards, one per evidence item, with one footnote", async () => {
    render(await ResultsPage());
    const evidence = section("evidence");
    const scope = within(evidence);

    expect(evidence).toHaveClass("bg-ink");
    expect(scope.getByRole("heading", { level: 2, name: "More campaign results" })).toBeInTheDocument();
    expect(scope.getByText("Each card is rebuilt from the original platform screenshot.")).toBeInTheDocument();
    // Designed cards, not raw screenshots.
    expect(evidence.querySelector("img")).toBeNull();
    expect(evidence.querySelectorAll("article")).toHaveLength(campaignEvidence.length);
    expect(scope.getAllByRole("button", { name: VIEW_SCREENSHOT_LABEL })).toHaveLength(campaignEvidence.length);

    for (const value of ["98.29%", "127,149", "140", "5.6K", "2.7%", "25", "759", "17"]) {
      expect(scope.getAllByText(value).length).toBeGreaterThan(0);
    }
    expect(scope.getByText("3,907 of 3,975 received test emails")).toBeInTheDocument();
    expect(scope.getByRole("table", { name: /Inbox placement by sender and recipient provider/ })).toBeInTheDocument();
    expect(scope.getAllByText("42 of 42").length).toBeGreaterThan(0);
    expect(scope.getByText("in spam").parentElement).toHaveTextContent("0 in spam");

    // No open rate is ever a headline number.
    expect(evidence.textContent).not.toMatch(/open rate|83\.9%|98%(?!\.)/i);

    // One footnote replaces every per-card italic disclaimer.
    expect(scope.getByText(RESULTS_FOOTNOTE)).toBeInTheDocument();
    expect(evidence.querySelector(".italic")).toBeNull();
    for (const item of campaignEvidence) {
      if (item.note) expect(scope.queryByText(item.note)).not.toBeInTheDocument();
    }
  });

  it("'View original screenshot' opens the evidence lightbox on that card's screenshot", async () => {
    const user = userEvent.setup();
    render(await ResultsPage());
    const buttons = within(section("evidence")).getAllByRole("button", { name: VIEW_SCREENSHOT_LABEL });

    await user.click(buttons[4]!);
    const dialog = await screen.findByRole("dialog");
    const smaller = campaignEvidence.find((item) => item.id === "instantly-result-98")!;
    expect(within(dialog).getByText(smaller.caption)).toBeInTheDocument();
    expect(within(dialog).getByText(`5 of ${campaignEvidence.length}`)).toBeInTheDocument();
  });

  it("testimonials show all nine reviews on dark cards, with stars only where the rating is confirmed", async () => {
    render(await ResultsPage());
    const scope = within(section("testimonials"));
    expect(scope.getByRole("heading", { level: 2, name: "What clients say" })).toBeInTheDocument();
    expect(scope.getByText("Real reviews from Upwork and Fiverr, copied word for word.")).toBeInTheDocument();

    const figures = section("testimonials").querySelectorAll("figure");
    expect(figures).toHaveLength(9);
    expect(testimonials).toHaveLength(9);
    testimonials.forEach((testimonial, index) => {
      const figure = within(figures[index] as HTMLElement);
      expect(figure.getByText(testimonial.quote)).toBeInTheDocument();
      if (testimonial.rating === 5) {
        expect(figure.getByRole("img", { name: "Rated 5 out of 5 stars" })).toBeInTheDocument();
      } else {
        expect(figure.queryByRole("img", { name: /Rated/ })).not.toBeInTheDocument();
      }
    });
  });

  it("keeps the 'Have a campaign we ran together?' section with one button", async () => {
    render(await ResultsPage());
    const scope = within(section("feature-your-results"));
    expect(scope.getByRole("heading", { level: 2, name: "Have a campaign we ran together?" })).toBeInTheDocument();
    const links = scope.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/contact");
  });
});
