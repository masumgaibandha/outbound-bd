// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

let mockPathname = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

vi.mock("@/components/public/logo", () => ({
  // eslint-disable-next-line @next/next/no-img-element -- test-only stand-in for next/image, never shipped.
  Logo: ({ className }: { className?: string }) => <img alt="Outbound BD" className={className} />,
}));

import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { SOCIAL_LINKS } from "@/lib/social-links";
import {
  FOOTER_GROUPS,
  INFRASTRUCTURE_PRICING_HREF,
  NAV_ITEMS,
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
} from "@/components/public/site-config";
import { SERVICES } from "@/components/public/services-data";

function desktopNav() {
  // The mobile panel is only rendered while open, so the one Primary nav is the desktop bar.
  return screen.getByRole("navigation", { name: "Primary" });
}

beforeEach(() => {
  mockPathname = "/";
});

describe("NAV_ITEMS", () => {
  it("is five items in order: Services, Proof, Pricing, Free Tools, About", () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual(["Services", "Proof", "Pricing", "Free Tools", "About"]);
  });

  it("no longer has Contact in the main nav, but the footer still does", () => {
    expect(JSON.stringify(NAV_ITEMS)).not.toContain('"/contact"');
    expect(FOOTER_GROUPS.flatMap((group) => group.links)).toContainEqual({ href: "/contact", label: "Contact" });
  });

  it("puts every service page and the infrastructure pricing link under Services", () => {
    const services = NAV_ITEMS[0];
    expect(services.type).toBe("dropdown");
    if (services.type !== "dropdown") return;
    const hrefs = services.items.map((item) => item.href);
    for (const service of SERVICES) expect(hrefs).toContain(`/services/${service.slug}`);
    expect(hrefs).toContain(INFRASTRUCTURE_PRICING_HREF);
  });

  it("gives every Proof link a one-line description", () => {
    const proof = NAV_ITEMS[1];
    if (proof.type !== "dropdown") throw new Error("Proof should be a dropdown");
    expect(proof.items.map((item) => item.href)).toEqual(["/results", "/case-studies", "/track-record"]);
    for (const item of proof.items) expect(item.description).toBeTruthy();
  });

  it("lists the checker (marked Free), the blog and all free tools under Free Tools", () => {
    const tools = NAV_ITEMS[3];
    if (tools.type !== "dropdown") throw new Error("Free Tools should be a dropdown");
    expect(tools.items[0]).toMatchObject({ href: "/tools/email-deliverability-checker", badge: "Free" });
    expect(tools.items.map((item) => item.href)).toContain("/blog");
    expect(tools.allLink).toEqual({ href: "/tools", label: "All free tools" });
  });
});

describe("SiteHeader dropdowns", () => {
  it("keeps the booking CTA unchanged", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: STRATEGY_CALL_LABEL })).toHaveAttribute("href", STRATEGY_CALL_HREF);
  });

  it("opens on click, shows the Free pill, and closes on Escape with focus back on the trigger", async () => {
    const user = userEvent.setup();
    render(<SiteHeader />);
    const trigger = within(desktopNav()).getByRole("button", { name: "Free Tools" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById(trigger.getAttribute("aria-controls")!)!;
    expect(panel).toBeVisible();
    const checker = within(panel).getByRole("link", { name: /Email Deliverability Checker/ });
    expect(checker).toHaveAttribute("href", "/tools/email-deliverability-checker");
    expect(within(checker).getByText("Free")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /All free tools/ })).toHaveAttribute("href", "/tools");

    checker.focus();
    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("toggles closed on a second click (touch)", async () => {
    const user = userEvent.setup();
    render(<SiteHeader />);
    const trigger = within(desktopNav()).getByRole("button", { name: "Proof" });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on a click outside", async () => {
    const user = userEvent.setup();
    render(
      <>
        <SiteHeader />
        <p>Outside</p>
      </>,
    );
    const trigger = within(desktopNav()).getByRole("button", { name: "Services" });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.pointerDown(screen.getByText("Outside"));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("moves into the panel with ArrowDown and between links with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<SiteHeader />);
    const trigger = within(desktopNav()).getByRole("button", { name: "Proof" });
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /^Results/ })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("link", { name: /^Case Studies/ })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("link", { name: /^Track Record/ })).toHaveFocus();
    await user.keyboard("{Home}{ArrowUp}");
    expect(trigger).toHaveFocus();
  });
});

describe("SiteHeader active group", () => {
  it.each([
    ["/services/email-deliverability", "Services"],
    ["/case-studies/us-sporting-goods-cold-email", "Proof"],
    ["/tools/email-deliverability-checker", "Free Tools"],
    ["/blog/some-post", "Free Tools"],
  ])("highlights the group for %s", (pathname, label) => {
    mockPathname = pathname;
    render(<SiteHeader />);
    const nav = desktopNav();
    expect(within(nav).getByRole("button", { name: label })).toHaveAttribute("data-active");
    for (const other of ["Services", "Proof", "Free Tools"].filter((name) => name !== label)) {
      expect(within(nav).getByRole("button", { name: other })).not.toHaveAttribute("data-active");
    }
  });

  it("highlights About on /about/founder and marks Pricing as the current page on /pricing", () => {
    mockPathname = "/about/founder";
    const { unmount } = render(<SiteHeader />);
    expect(within(desktopNav()).getByRole("link", { name: "About" })).toHaveAttribute("data-active");
    unmount();

    mockPathname = "/pricing";
    render(<SiteHeader />);
    expect(within(desktopNav()).getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "page");
    // The infrastructure anchor lives on /pricing but must not light up Services.
    expect(within(desktopNav()).getByRole("button", { name: "Services" })).not.toHaveAttribute("data-active");
  });
});

describe("SiteHeader mobile menu", () => {
  it("uses the same groups as collapsible sections and opens the current one", async () => {
    mockPathname = "/tools";
    const user = userEvent.setup();
    render(<SiteHeader />);
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const mobile = document.getElementById("mobile-nav")!;
    const summaries = Array.from(mobile.querySelectorAll("summary")).map((summary) => summary.textContent);
    expect(summaries).toEqual(["Services", "Proof", "Free Tools"]);
    const details = Array.from(mobile.querySelectorAll("details"));
    expect(details.map((detail) => detail.open)).toEqual([false, false, true]);
    expect(within(mobile).getByRole("link", { name: "Pricing" })).toHaveAttribute("href", "/pricing");
    expect(within(mobile).getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");

    await user.keyboard("{Escape}");
    expect(document.getElementById("mobile-nav")).toBeNull();
  });

  it("closes when a link to the current page is tapped (no pathname change)", async () => {
    mockPathname = "/pricing";
    const user = userEvent.setup();
    render(<SiteHeader />);
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const mobile = document.getElementById("mobile-nav")!;
    await user.click(within(mobile).getByText("Services"));
    await user.click(within(mobile).getByRole("link", { name: "Infrastructure Pricing" }));
    expect(document.getElementById("mobile-nav")).toBeNull();
  });
});

describe("SiteFooter", () => {
  it("groups links like the header", () => {
    render(<SiteFooter />);
    for (const label of ["Services", "Proof", "Free Tools", "Company"]) {
      expect(screen.getByRole("navigation", { name: label })).toBeInTheDocument();
    }
    expect(
      within(screen.getByRole("navigation", { name: "Free Tools" })).getByRole("link", {
        name: /Email Deliverability Checker/,
      }),
    ).toHaveAttribute("href", "/tools/email-deliverability-checker");
    expect(within(screen.getByRole("navigation", { name: "Company" })).getByRole("link", { name: "Contact" })).toHaveAttribute(
      "href",
      "/contact",
    );
  });

  it("links every social profile as a labelled icon that opens in a new tab", () => {
    render(<SiteFooter />);
    const list = screen.getByRole("list", { name: "Outbound BD elsewhere" });
    const links = within(list).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(SOCIAL_LINKS.map((link) => link.url));
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link.getAttribute("aria-label")).toMatch(/\(opens in a new tab\)$/);
    }
  });
});
