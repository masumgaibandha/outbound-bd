// @vitest-environment jsdom
import { render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DarkTestimonialCard } from "@/components/public/dark-testimonial-card";
import { TestimonialCard } from "@/components/public/testimonial-card";
import { testimonials } from "@/components/public/testimonials-data";

const rated = testimonials.find((t) => t.rating === 5)!;
const unrated = testimonials.find((t) => t.rating === undefined)!;

describe.each([
  ["light TestimonialCard (/testimonials, /agencies)", TestimonialCard, "text-action"],
  ["DarkTestimonialCard (home, /results)", DarkTestimonialCard, "text-action-dark"],
] as const)("%s", (_name, Card, markColor) => {
  it("puts terracotta quote marks inline, directly around the review text", () => {
    const { container } = render(<Card testimonial={rated} />);
    const paragraph = container.querySelector("blockquote > p")!;

    // Reads “Great freelancer... with no line break between mark and text.
    expect(paragraph.textContent).toBe(`“${rated.quote}”`);
    const [open, text, close] = Array.from(paragraph.children) as HTMLElement[];
    expect(open).toHaveTextContent("“");
    expect(close).toHaveTextContent("”");
    expect(text).toHaveTextContent(rated.quote);
    for (const mark of [open!, close!]) {
      expect(mark.tagName).toBe("SPAN");
      expect(mark).toHaveClass(markColor, "align-baseline", "leading-0");
      expect(mark.className).toMatch(/text-\[1\.\d+em\]/);
    }
  });

  it("has no separate large quote mark above the text", () => {
    const { container } = render(<Card testimonial={rated} />);
    const marks = Array.from(container.querySelectorAll("figure *")).filter(
      (el) => el.children.length === 0 && el.textContent === "“",
    );
    expect(marks).toHaveLength(1);
    expect(marks[0]!.closest("blockquote")).not.toBeNull();
    expect(container.querySelector(".text-7xl")).toBeNull();
  });
});

describe("DarkTestimonialCard stars", () => {
  it("keeps stars at the top right, only for a confirmed rating", () => {
    const { container } = render(<DarkTestimonialCard testimonial={rated} />);
    const stars = within(container).getByRole("img", { name: "Rated 5 out of 5 stars" });
    expect(stars.parentElement).toHaveClass("justify-end");
    expect(stars.compareDocumentPosition(container.querySelector("blockquote")!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );

    const { container: plain } = render(<DarkTestimonialCard testimonial={unrated} />);
    expect(within(plain).queryByRole("img", { name: /Rated/ })).toBeNull();
  });
});
