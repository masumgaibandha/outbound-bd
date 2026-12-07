// @vitest-environment jsdom
import "../helpers/test-public-env";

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

import CaseStudiesPage, { metadata as indexMetadata } from "@/app/(public)/case-studies/page";
import CaseStudyPage, {
  metadata as caseStudyMetadata,
} from "@/app/(public)/case-studies/us-sporting-goods-cold-email/page";
import { US_SPORTING_GOODS_CASE_STUDY as CASE_STUDY } from "@/components/public/case-studies-data";
import {
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
} from "@/components/public/site-config";

import { footerNavLinks, headerNavLinks } from "../helpers/nav";

describe("Case Studies navigation", () => {
  it("appears in the main nav and the footer", () => {
    expect(headerNavLinks()).toContainEqual({ href: "/case-studies", label: "Case Studies" });
    expect(footerNavLinks()).toContainEqual({ href: "/case-studies", label: "Case Studies" });
  });
});

describe("/case-studies index", () => {
  it("has its own canonical", () => {
    expect(indexMetadata.alternates?.canonical).toBe("/case-studies");
  });

  it("renders one card with thumbnail, title, three key stats and a link", () => {
    render(<CaseStudiesPage />);
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(1);
    const card = within(cards[0]!);

    expect(card.getByRole("img", { name: CASE_STUDY.thumbnailAlt })).toBeInTheDocument();
    expect(card.getByRole("link", { name: CASE_STUDY.hero.heading })).toHaveAttribute("href", CASE_STUDY.href);
    expect(CASE_STUDY.cardStats).toHaveLength(3);
    for (const stat of CASE_STUDY.cardStats) {
      expect(card.getByText(stat.value)).toBeInTheDocument();
      expect(card.getByText(stat.label)).toBeInTheDocument();
    }
  });
});

describe("/case-studies/us-sporting-goods-cold-email", () => {
  it("has its own title, description, canonical and article Open Graph data", () => {
    expect(caseStudyMetadata.title).toBe(CASE_STUDY.metaTitle);
    expect(caseStudyMetadata.description).toBe(CASE_STUDY.metaDescription);
    expect(caseStudyMetadata.alternates?.canonical).toBe(CASE_STUDY.href);
    expect(caseStudyMetadata.openGraph).toMatchObject({ type: "article", url: CASE_STUDY.href });
  });

  it("renders the approved hero, snapshot, challenge and four steps in order", () => {
    render(<CaseStudyPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "42 interested leads from 4,800 US high school coaches in 6 weeks",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("How I fixed email delivery and rebuilt the lead list for a US sporting goods brand."),
    ).toBeInTheDocument();
    for (const tag of ["Cold email", "LinkedIn", "Deliverability"]) {
      expect(screen.getByRole("list", { name: "Channels" })).toHaveTextContent(tag);
    }
    const hero = within(screen.getByRole("heading", { level: 1 }).closest("section")!);
    for (const [label, value] of [
      ["Industry", "Sporting goods"],
      ["Market", "United States"],
      ["Audience", "High school coaches"],
      ["Period", "Feb to Nov 2026"],
    ]) {
      expect(hero.getByText(label!)).toBeInTheDocument();
      expect(hero.getByText(value!)).toBeInTheDocument();
    }

    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "The challenge",
      "What I did",
      "Results",
      "Want results like this for your business?",
    ]);
    expect(screen.getByText(CASE_STUDY.challenge.body)).toBeInTheDocument();

    const steps = screen.getAllByRole("listitem").filter((li) => li.closest("ol"));
    expect(steps.map((li) => li.textContent?.replace(/^\d\d/, ""))).toEqual([
      "Built and warmed up 300 inboxes",
      "Fixed email routing in Instantly so emails reached Microsoft inboxes",
      "Sourced a new coach list with job title and school name",
      "Ran LinkedIn outreach by hand, each note written personally",
    ]);
  });

  it("results band shows every approved figure in designed cards, on a dark band", () => {
    render(<CaseStudyPage />);
    const results = document.getElementById("results")!;
    expect(results).toHaveClass("bg-ink");
    const scope = within(results);

    expect(results.querySelectorAll("article")).toHaveLength(3);
    for (const value of ["4,800", "115", "2.4%", "42", "1.3M", "2,000", "26x", "709", "167", "29"]) {
      expect(scope.getAllByText(value).length).toBeGreaterThan(0);
    }
    expect(scope.getByText("Oct 16 to Nov 27, 2026")).toBeInTheDocument();
    expect(scope.getByText("36.5% of replies became interested leads.")).toBeInTheDocument();
    expect(scope.getByText("(24%)")).toBeInTheDocument();
  });

  it("'View full screenshot' opens the evidence lightbox on that screenshot", async () => {
    const user = userEvent.setup();
    render(<CaseStudyPage />);
    const results = within(document.getElementById("results")!);

    expect(results.getByRole("img", { name: CASE_STUDY.results.screenshots[0].evidence.alt })).toBeInTheDocument();
    expect(results.getByRole("img", { name: CASE_STUDY.results.screenshots[1].evidence.alt })).toBeInTheDocument();

    const buttons = results.getAllByRole("button", { name: /View full screenshot/ });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]!);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(CASE_STUDY.results.screenshots[1].evidence.caption)).toBeInTheDocument();
    expect(within(dialog).getByText("2 of 2")).toBeInTheDocument();
  });

  it("ends with the shared booking CTA", () => {
    render(<CaseStudyPage />);
    const ctas = screen.getAllByRole("link", { name: STRATEGY_CALL_LABEL });
    expect(ctas.at(-1)).toHaveAttribute("href", STRATEGY_CALL_HREF);
  });

  it("embeds Article JSON-LD", () => {
    const { container } = render(<CaseStudyPage />);
    const script = container.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(script!.textContent!);
    expect(data).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: CASE_STUDY.hero.heading,
      datePublished: CASE_STUDY.datePublished,
      mainEntityOfPage: { "@id": `http://localhost:3000${CASE_STUDY.href}` },
      image: ["http://localhost:3000/case-studies/case-study-thumbnail.png"],
    });
  });
});
