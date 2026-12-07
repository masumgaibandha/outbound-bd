// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ src, alt, className }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} className={className} />
  ),
}));

const getSiteContentMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/get-site-content", () => ({ getSiteContent: getSiteContentMock }));

import TrackRecordPage from "@/app/(public)/track-record/page";
import { FOOTER_EXPLORE_LINKS, NAV_ITEMS } from "@/components/public/site-config";
import { SITE_CONTENT_REGISTRY, type SiteContentKey } from "@/lib/site-content/registry";

beforeEach(() => {
  getSiteContentMock.mockImplementation(async (key: SiteContentKey) => SITE_CONTENT_REGISTRY[key].defaults);
});

describe("/track-record", () => {
  it("shows the combined total, the three platform cards, grouped reviews and both profiles", async () => {
    const { container } = render(await TrackRecordPage());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^420\+ projects completed over \d+\+ years$/);
    for (const name of ["Upwork", "Fiverr", "Direct clients"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByRole("heading", { name: /Upwork reviews/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Fiverr reviews/ })).toBeInTheDocument();
    expect(screen.getByText("Full-stack web development")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Fiverr profile/ })[0]).toHaveAttribute("href", "https://www.fiverr.com/expertlead");
    expect(container.textContent).not.toMatch(/Top Rated on Fiverr|Top Rated seller/);
  });

  it("is in the nav, footer and both blocks' revalidate paths", () => {
    expect(NAV_ITEMS).toContainEqual({ type: "link", href: "/track-record", label: "Track Record" });
    expect(FOOTER_EXPLORE_LINKS).toContainEqual({ href: "/track-record", label: "Track Record" });
    expect(SITE_CONTENT_REGISTRY["founder-stats"].paths).toContain("/track-record");
    expect(SITE_CONTENT_REGISTRY.testimonials.paths).toContain("/track-record");
  });
});
