// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

// The footer logo is a static image import, a bare string under Vitest,
// which next/image rejects; same stand-in as the homepage test.
vi.mock("next/image", () => ({
  default: ({ src, alt, className }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} className={className} />
  ),
}));

import ToolsIUsePage, { metadata } from "@/app/(public)/tools-i-use/page";
import { SiteFooter } from "@/components/public/site-footer";
import { NAV_ITEMS, STRATEGY_CALL_HREF, STRATEGY_CALL_LABEL } from "@/components/public/site-config";
import { AFFILIATE_TOOLS } from "@/lib/affiliate-tools";

describe("/tools-i-use", () => {
  it("has its own title, description and canonical", () => {
    expect(metadata.title).toBe("Tools I Use to Run Cold Email");
    expect(metadata.description).toBeTruthy();
    expect(metadata.alternates?.canonical).toBe("/tools-i-use");
  });

  it("shows the heading, intro and affiliate disclosure", () => {
    render(<ToolsIUsePage />);
    expect(screen.getByRole("heading", { level: 1, name: "Tools I use to run cold email" })).toBeInTheDocument();
    expect(
      screen.getByText("These are the tools I use every week for my own outreach and client campaigns."),
    ).toBeInTheDocument();
    expect(screen.getByTestId("affiliate-disclosure")).toHaveTextContent(
      "Some links on this page are affiliate links. If you buy through them, I may earn a commission at no extra cost to you. I only list tools I use.",
    );
  });

  it("renders every configured tool with a sponsored, new-tab Visit link", () => {
    render(<ToolsIUsePage />);
    for (const tool of AFFILIATE_TOOLS) {
      expect(screen.getByRole("heading", { level: 3, name: tool.name })).toBeInTheDocument();
      expect(screen.getByText(tool.description)).toBeInTheDocument();
      const link = screen.getByRole("link", { name: new RegExp(`^Visit ${tool.name}`) });
      expect(link).toHaveAttribute("href", tool.url);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "sponsored noopener noreferrer");
    }
  });

  it("ends with the done-for-you booking CTA", () => {
    render(<ToolsIUsePage />);
    const heading = screen.getByRole("heading", { level: 2, name: "Rather have it done for you?" });
    const cta = within(heading.closest("section") as HTMLElement).getByRole("link", { name: STRATEGY_CALL_LABEL });
    expect(cta).toHaveAttribute("href", STRATEGY_CALL_HREF);
  });

  it("is linked from the footer but not the main nav", () => {
    render(<SiteFooter />);
    expect(screen.getByRole("link", { name: "Tools I Use" })).toHaveAttribute("href", "/tools-i-use");
    const navHrefs = NAV_ITEMS.flatMap((item) => (item.type === "link" ? [item.href] : item.items.map((link) => link.href)));
    expect(navHrefs).not.toContain("/tools-i-use");
  });
});
