// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Every page that shows the founder stats reads them through
 * getSiteContent("founder-stats"). Here that returns figures different from
 * the TS defaults, so a page still printing the TS file (or a hardcoded
 * number) would fail.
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

const EDITED: FounderStatsContent = {
  ...FOUNDER_STATS_DEFAULT,
  upworkJobs: 301,
  upworkHours: "23,500+",
  upworkJobSuccess: "97%",
  // 13 whole years at the frozen test date (2026-12-07).
  experienceStart: "2013-11",
};

const getSiteContentMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/get-site-content", () => ({ getSiteContent: getSiteContentMock }));

import AboutPage from "@/app/(public)/about/page";
import FounderPage, { generateMetadata as founderMetadata } from "@/app/(public)/about/founder/page";
import HomePage from "@/app/(public)/page";
import AgenciesLandingPage from "@/app/agencies/page";
import ColdEmailLandingPage from "@/app/cold-email/page";
import { TrustMetrics } from "@/components/masterclass/TrustMetrics";
import { masterclassCredibilityLine, trustMetrics } from "@/data/masterclass-content";
import { FOUNDER_STATS_DEFAULT, type FounderStatsContent } from "@/lib/site-content/founder-stats";
import { SITE_CONTENT_REGISTRY, type SiteContentKey } from "@/lib/site-content/registry";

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
    key === "founder-stats" ? EDITED : SITE_CONTENT_REGISTRY[key].defaults,
  );
  vi.stubGlobal("IntersectionObserver", NoopIntersectionObserver);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-07T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("pages read the founder stats from the content store", () => {
  it("home: hero trust line, metrics strip and Job Success badge", async () => {
    render(await HomePage());
    expect(getSiteContentMock).toHaveBeenCalledWith("founder-stats");
    expect(screen.getByText("Top Rated on Upwork · 97% Job Success · 301 jobs · 13+ years in cold outreach")).toBeInTheDocument();
    expect(screen.getByText("470+")).toBeInTheDocument();
    expect(screen.getByText("23,500+")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /97% Job Success/ })).toBeInTheDocument();
    expect(screen.queryByText(/100% Job Success|276 jobs/)).not.toBeInTheDocument();
  });

  it("about: founder teaser", async () => {
    render(await AboutPage());
    expect(screen.getByText(/Top Rated\s+on Upwork with 97% Job Success, based in Bangladesh/)).toBeInTheDocument();
  });

  it("about/founder: badge, story, stats strip, profile card and meta description", async () => {
    render(await FounderPage());
    expect(screen.getByRole("link", { name: /^97% Job Success/ })).toBeInTheDocument();
    expect(screen.getByText(/I am Top Rated on Upwork \(97% Job Success\) and Fiverr/)).toBeInTheDocument();
    expect(screen.getByText("Top Rated profile with 97% Job Success, job history and client reviews.")).toBeInTheDocument();
    expect(screen.getByText("470+")).toBeInTheDocument();
    expect(screen.getByText("13+")).toBeInTheDocument();

    const metadata = await founderMetadata();
    expect(metadata.description).toContain("Top Rated on Upwork (97% Job Success) and Fiverr");
    expect(metadata.title).toBe("About the Founder");
  });

  it.each([
    ["/agencies", AgenciesLandingPage],
    ["/cold-email", ColdEmailLandingPage],
  ])("%s: hero trust line", async (_path, Page) => {
    render(await Page());
    expect(screen.getByText("Top Rated on Upwork · 97% Job Success · 301 jobs · 23,500+ hours · 13+ years")).toBeInTheDocument();
  });

  it("masterclass: credibility line and trust metrics in Bengali digits", () => {
    expect(masterclassCredibilityLine(EDITED)).toBe(
      "Top Rated Upwork Freelancer • $100K+ Earnings • ৩০১টি কাজ • ২৩,৫০০+ ঘণ্টা",
    );
    render(<TrustMetrics metrics={trustMetrics(EDITED)} />);
    expect(screen.getByText("৩০১+")).toBeInTheDocument();
    expect(screen.getByText("২৩,৫০০+")).toBeInTheDocument();
    expect(screen.getByText("৯৭%")).toBeInTheDocument();
  });
});
