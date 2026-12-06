// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Every page that shows pricing reads it through getSiteContent("pricing").
 * Here that returns an edited catalog, so a page still printing
 * pricing-catalog.ts would fail.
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

import HomePage from "@/app/(public)/page";
import PricingPage, { generateMetadata as pricingMetadata } from "@/app/(public)/pricing/page";
import ServicePage from "@/app/(public)/services/[slug]/page";
import AgenciesLandingPage from "@/app/agencies/page";
import { PRICING_DEFAULT, type PricingContent } from "@/lib/site-content/pricing";
import { SITE_CONTENT_REGISTRY, type SiteContentKey } from "@/lib/site-content/registry";

const EDITED: PricingContent = structuredClone(PRICING_DEFAULT);
EDITED.plans[0] = { ...EDITED.plans[0], name: "Starter", monthlyPriceCents: 45_000, setupPriceCents: 25_000, tagline: "Edited tagline." };
EDITED.plans[1] = { ...EDITED.plans[1], features: ["Edited feature A", "Edited feature B"] };
EDITED.oneTimeOffers[0] = { ...EDITED.oneTimeOffers[0], name: "Edited audit", priceCents: 34_900, priceFrom: true };
EDITED.planNotes = ["Edited plan note."];
EDITED.terms = ["Edited term."];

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
    key === "pricing" ? EDITED : SITE_CONTENT_REGISTRY[key].defaults,
  );
  vi.stubGlobal("IntersectionObserver", NoopIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pages read pricing from the content store", () => {
  it("/pricing: plan cards, comparison headers, notes, terms, one-time services and meta description", async () => {
    render(await PricingPage());
    expect(getSiteContentMock).toHaveBeenCalledWith("pricing");
    expect(screen.getAllByText("Starter").length).toBeGreaterThanOrEqual(2); // card and comparison header
    expect(screen.getByText("$450")).toBeInTheDocument();
    expect(screen.getByText("+ $250 one-time setup")).toBeInTheDocument();
    expect(screen.getByText("Edited tagline.")).toBeInTheDocument();
    expect(screen.getByText("Edited feature A")).toBeInTheDocument();
    expect(screen.getByText("$450/month")).toBeInTheDocument();
    expect(within(screen.getByTestId("pricing-plan-notes")).getByText("Edited plan note.")).toBeInTheDocument();
    expect(screen.queryByText(PRICING_DEFAULT.planNotes[0])).not.toBeInTheDocument();
    expect(screen.getByText("Edited term.")).toBeInTheDocument();
    expect(screen.getByText("Edited audit")).toBeInTheDocument();
    expect(screen.getByText(/from \$349/)).toBeInTheDocument();
    expect(screen.queryByText("Launch")).not.toBeInTheDocument();

    expect((await pricingMetadata()).description).toContain("from $450 a month");
  });

  it("home: the starting price in the pricing teaser", async () => {
    render(await HomePage());
    expect(screen.getByTestId("home-pricing-starting")).toHaveTextContent("$450");
  });

  it("/agencies: the margin math uses the lowest live plan price", async () => {
    render(await AgenciesLandingPage());
    const figures = screen.getAllByTestId("agency-math-figure").map((figure) => figure.textContent);
    expect(figures[1]).toContain("$450");
    expect(figures[2]).toContain("$1,050");
  });

  it("/services/[slug]: the pricing line", async () => {
    render(await ServicePage({ params: Promise.resolve({ slug: "cold-email-outreach" }) }));
    expect(screen.getByText(/from \$450 a month/)).toBeInTheDocument();
  });
});
