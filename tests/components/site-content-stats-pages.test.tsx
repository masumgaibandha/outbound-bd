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
  fiverrLevel: "Level 1 Seller",
  fiverrRating: "4.8",
  fiverrReviews: 70,
  // 13 whole years at the frozen test date (2026-12-07).
  experienceStart: "2013-11",
  upworkProfileUrl: "https://www.upwork.com/freelancers/~edited",
  fiverrProfileUrl: "https://www.fiverr.com/edited",
};

/** Figures and claims the site must never show again. */
const STALE = /\b276\b|Upwork jobs|\b10\+ years|\b11\+ years|more than ten years|Top Rated on (Fiverr|both)|Top Rated seller|Upwork \([^)]*\) and Fiverr|১১ বছর|২৪০টির/;

const getSiteContentMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/get-site-content", () => ({ getSiteContent: getSiteContentMock }));

import AboutPage from "@/app/(public)/about/page";
import FounderPage, { generateMetadata as founderMetadata } from "@/app/(public)/about/founder/page";
import HomePage from "@/app/(public)/page";
import AgenciesLandingPage from "@/app/agencies/page";
import ColdEmailLandingPage from "@/app/cold-email/page";
import { TrustMetrics } from "@/components/masterclass/TrustMetrics";
import {
  heroDescription,
  instructorParagraphs,
  masterclassCredibilityLine,
  masterclassMetaDescription,
  trustMetrics,
} from "@/data/masterclass-content";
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
  it("home: hero trust line, metrics strip, badges and profile links", async () => {
    render(await HomePage());
    expect(getSiteContentMock).toHaveBeenCalledWith("founder-stats");
    expect(screen.getByTestId("hero-trust-line")).toHaveTextContent(
      "470+ projects completed · Top Rated on Upwork · 97% Job Success · Fiverr Level 1 Seller · 4.8★ · 13+ years in cold outreach",
    );
    expect(screen.getByText("470+")).toBeInTheDocument();
    expect(screen.getByText("Projects completed (Upwork, Fiverr and direct clients)")).toBeInTheDocument();
    expect(screen.getByText("23,500+")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /97% Job Success/ })).toHaveAttribute("href", EDITED.upworkProfileUrl);
    expect(screen.getByRole("link", { name: /Fiverr Level 1 Seller · 4\.8★/ })).toHaveAttribute("href", EDITED.fiverrProfileUrl);
    expect(screen.getByRole("link", { name: /View verified Fiverr profile/ })).toHaveAttribute("href", EDITED.fiverrProfileUrl);
    expect(screen.queryByText(/100% Job Success|276 jobs/)).not.toBeInTheDocument();
  });

  it("about: founder teaser", async () => {
    render(await AboutPage());
    expect(
      screen.getByText(
        /13\+ years in B2B lead generation and cold email outreach, with 470\+ projects completed across Upwork, Fiverr and direct clients\. Top Rated on Upwork with 97% Job Success, a Level 1 Seller on Fiverr \(4\.8★\), based in Bangladesh/,
      ),
    ).toBeInTheDocument();
  });

  it("about/founder: badges, story, stats strip, profile cards and meta description", async () => {
    render(await FounderPage());
    expect(screen.getByRole("link", { name: /^97% Job Success/ })).toHaveAttribute("href", EDITED.upworkProfileUrl);
    expect(screen.getByRole("link", { name: /^Fiverr Level 1 Seller · 4\.8★/ })).toHaveAttribute("href", EDITED.fiverrProfileUrl);
    expect(screen.getByText(/^I have spent 13\+ years in B2B lead generation/)).toBeInTheDocument();
    expect(
      screen.getByText(
        /I have completed 470\+ projects across Upwork, Fiverr and direct clients\. I am Top Rated on Upwork \(97% Job Success\) and a Level 1 Seller on Fiverr \(4\.8★ from 70 reviews\)/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Top Rated profile with 97% Job Success, 301 jobs and client reviews.")).toBeInTheDocument();
    expect(screen.getByText("Level 1 Seller with 128 completed orders, rated 4.8★ from 70 reviews.")).toBeInTheDocument();
    expect(screen.getByText("470+")).toBeInTheDocument();
    expect(screen.getByText("13+")).toBeInTheDocument();

    const metadata = await founderMetadata();
    expect(metadata.description).toContain(
      "13+ years in B2B lead generation and cold email outreach, 470+ projects completed across Upwork, Fiverr and direct clients. Top Rated on Upwork (97% Job Success) and Level 1 Seller on Fiverr",
    );
    expect(metadata.title).toBe("About the Founder");
  });

  it.each([
    ["/agencies", AgenciesLandingPage],
    ["/cold-email", ColdEmailLandingPage],
  ])("%s: hero trust line", async (_path, Page) => {
    render(await Page());
    expect(screen.getByText("470+ projects completed · Top Rated on Upwork · 97% Job Success · 23,500+ Upwork hours · 13+ years")).toBeInTheDocument();
  });

  it("drops Top Rated wording everywhere when the box is cleared", async () => {
    getSiteContentMock.mockImplementation(async (key: SiteContentKey) =>
      key === "founder-stats" ? { ...EDITED, upworkTopRated: false } : SITE_CONTENT_REGISTRY[key].defaults,
    );
    const { container } = render(await HomePage());
    expect(container.textContent).not.toMatch(/Top Rated/);
    expect(screen.getByTestId("hero-trust-line").textContent).toMatch(/^470\+ projects completed · Upwork · 97% Job Success/);
  });

  it("masterclass: Bengali credibility line, trust metrics, hero, story and meta description", () => {
    expect(masterclassCredibilityLine(EDITED)).toBe(
      "Top Rated Upwork Freelancer • $100K+ Earnings • Upwork-এ ২৩,৫০০+ ঘণ্টা • Fiverr Level 1 Seller (৪.৮★) • মোট ৪৭০+ প্রজেক্ট সম্পন্ন",
    );
    render(<TrustMetrics metrics={trustMetrics(EDITED)} />);
    expect(screen.getByText("৪৭০+")).toBeInTheDocument();
    expect(screen.getAllByText("সম্পন্ন প্রজেক্ট (Upwork, Fiverr ও direct client)").length).toBeGreaterThan(0);
    expect(screen.getByText("২৩,৫০০+")).toBeInTheDocument();
    expect(screen.getByText("৯৭%")).toBeInTheDocument();
    expect(screen.getByText("৪.৮★")).toBeInTheDocument();
    expect(screen.getAllByText("Fiverr রেটিং · Level 1 Seller").length).toBeGreaterThan(0);

    expect(heroDescription(EDITED)).toMatch(/^১৩ বছরের বেশি সময়ের হাতে-কলমে/);
    expect(masterclassMetaDescription(EDITED)).toContain("১৩ বছরের বেশি সময়ের অভিজ্ঞতা থেকে");
    const story = instructorParagraphs(EDITED).join(" ");
    expect(story).toContain("গত ১৩ বছরের বেশি সময় ধরে");
    expect(story).toContain(
      "Upwork-এ ২৩,৫০০+ ঘণ্টা ও ৩০১টি job, Fiverr-এ ১২৮টি completed order (Level 1 Seller, ৪.৮★) এবং সরাসরি client-দের সঙ্গে ৫০+ project মিলিয়ে মোট ৪৭০+ project সম্পন্ন করেছি।",
    );
  });
});

describe("no stale figures or Fiverr Top Rated claims", () => {
  beforeEach(() => {
    getSiteContentMock.mockImplementation(async (key: SiteContentKey) => SITE_CONTENT_REGISTRY[key].defaults);
  });

  it.each([
    ["/", HomePage],
    ["/about", AboutPage],
    ["/about/founder", FounderPage],
    ["/agencies", AgenciesLandingPage],
    ["/cold-email", ColdEmailLandingPage],
  ])("%s shows 420+ and 12+ from the defaults and nothing stale", async (_path, Page) => {
    const { container } = render(await Page());
    expect(container.textContent).toMatch(/420\+/);
    expect(container.textContent).not.toMatch(STALE);
  });

  it("founder meta description and masterclass copy", async () => {
    expect((await founderMetadata()).description).not.toMatch(STALE);
    const masterclass = [
      masterclassCredibilityLine(FOUNDER_STATS_DEFAULT),
      heroDescription(FOUNDER_STATS_DEFAULT),
      masterclassMetaDescription(FOUNDER_STATS_DEFAULT),
      ...instructorParagraphs(FOUNDER_STATS_DEFAULT),
      ...trustMetrics(FOUNDER_STATS_DEFAULT).flatMap((metric) => [metric.value, metric.label]),
    ].join(" ");
    expect(masterclass).not.toMatch(STALE);
    expect(masterclass).toContain("৪২০+");
    expect(masterclass).toContain("১২ বছরের বেশি");
  });
});
