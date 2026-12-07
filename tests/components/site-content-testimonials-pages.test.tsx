// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Every page that shows testimonials reads them through
 * getSiteContent("testimonials"). Here that returns an edited list: one
 * quote changed, one featured review hidden, the order reversed.
 */

vi.mock("next/image", () => ({
  default: ({ src, alt, className }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} className={className} />
  ),
}));

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const getSiteContentMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/get-site-content", () => ({ getSiteContent: getSiteContentMock }));

import FounderPage from "@/app/(public)/about/founder/page";
import HomePage from "@/app/(public)/page";
import ResultsPage from "@/app/(public)/results/page";
import TestimonialsPage from "@/app/(public)/testimonials/page";
import AgenciesLandingPage from "@/app/agencies/page";
import { SITE_CONTENT_REGISTRY, type SiteContentKey } from "@/lib/site-content/registry";
import { TESTIMONIALS_DEFAULT } from "@/lib/site-content/testimonials";

const EDITED_QUOTE = "Edited quote, copied word for word from the review.";
const HIDDEN_ID = "upwork-cold-email-campaigns"; // featured on home, founder page and /agencies
const HIDDEN_QUOTE = TESTIMONIALS_DEFAULT.items.find((item) => item.id === HIDDEN_ID)!.quote;

const EDITED = {
  items: TESTIMONIALS_DEFAULT.items
    .map((item) => ({
      ...item,
      ...(item.id === "upwork-sixth-project" ? { quote: EDITED_QUOTE } : {}),
      ...(item.id === HIDDEN_ID ? { hidden: true } : {}),
    }))
    .reverse(),
};

class NoopIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

beforeEach(() => {
  getSiteContentMock.mockReset();
  getSiteContentMock.mockImplementation(async (key: SiteContentKey) =>
    key === "testimonials" ? EDITED : SITE_CONTENT_REGISTRY[key].defaults,
  );
  vi.stubGlobal("IntersectionObserver", NoopIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function quotesInOrder(): string[] {
  return Array.from(document.querySelectorAll("blockquote")).map((node) => node.textContent ?? "");
}

describe("pages read the testimonials from the content store", () => {
  it.each([
    ["/testimonials", TestimonialsPage],
    ["/results", ResultsPage],
  ])("%s: every visible testimonial, in saved order, without the hidden one", async (_path, Page) => {
    render(await Page());
    expect(getSiteContentMock).toHaveBeenCalledWith("testimonials");
    expect(screen.getByText(new RegExp(EDITED_QUOTE))).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(HIDDEN_QUOTE.slice(0, 40)))).not.toBeInTheDocument();
    const quotes = quotesInOrder();
    expect(quotes).toHaveLength(TESTIMONIALS_DEFAULT.items.length - 1);
    // Saved order is the code order reversed, so the last code entry comes first.
    expect(quotes[0]).toContain(TESTIMONIALS_DEFAULT.items.at(-1)!.quote.slice(0, 40));
  });

  it("home: the featured reviews minus the hidden one", async () => {
    render(await HomePage());
    const section = document.getElementById("testimonials")!;
    expect(section.querySelectorAll("blockquote")).toHaveLength(2);
    expect(section.textContent).toContain(EDITED_QUOTE);
    expect(section.textContent).not.toContain(HIDDEN_QUOTE.slice(0, 40));
  });

  it("about/founder: the featured reviews minus the hidden one", async () => {
    render(await FounderPage());
    expect(screen.getByText(new RegExp(EDITED_QUOTE))).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(HIDDEN_QUOTE.slice(0, 40)))).not.toBeInTheDocument();
  });

  it("/agencies: only the visible featured review", async () => {
    render(await AgenciesLandingPage());
    expect(screen.queryByText(new RegExp(HIDDEN_QUOTE.slice(0, 40)))).not.toBeInTheDocument();
    expect(screen.getByText(/we had the challenging task of establishing multiple domains/)).toBeInTheDocument();
  });
});
