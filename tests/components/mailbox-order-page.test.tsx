// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ src, alt, className }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} className={className} />
  ),
}));

const getSiteContentMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/get-site-content", () => ({ getSiteContent: getSiteContentMock }));

import ColdEmailInboxesPage, { metadata } from "@/app/(public)/cold-email-inboxes/page";
import { InfrastructurePricingSection } from "@/components/public/infrastructure-pricing-section";
import { ORDER_REQUEST_NOTE } from "@/components/public/mailbox-order-form";
import { SiteFooter } from "@/components/public/site-footer";
import { MAILBOX_ORDER_HREF, NAV_ITEMS } from "@/components/public/site-config";
import { INFRASTRUCTURE_DEFAULT, type InfrastructureContent } from "@/lib/site-content/infrastructure";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";

const EDITED: InfrastructureContent = {
  ...INFRASTRUCTURE_DEFAULT,
  inboxPriceCents: 300,
  inboxMinimum: 6,
  domainPricePerYearCents: 1500,
  setupFeeCents: 2500,
};

function useContent(content: InfrastructureContent) {
  getSiteContentMock.mockImplementation(async () => content);
}

async function renderPage() {
  render(await ColdEmailInboxesPage());
}

function summary() {
  return within(screen.getByTestId("order-summary"));
}

beforeEach(() => {
  useContent(INFRASTRUCTURE_DEFAULT);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("/cold-email-inboxes", () => {
  it("has its own title, description and canonical, and is refreshed by infrastructure saves", () => {
    expect(metadata.title).toBe("Order Cold Email Inboxes: Google Workspace and Microsoft 365");
    expect(metadata.alternates?.canonical).toBe("/cold-email-inboxes");
    expect(SITE_CONTENT_REGISTRY.infrastructure.paths).toContain("/cold-email-inboxes");
  });

  it("shows the hero, what's included, how it works and the FAQ with prices from admin content", async () => {
    useContent(EDITED);
    await renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Order cold email inboxes" })).toBeInTheDocument();
    expect(screen.getByText(/on your own domains or domains we buy for you\. \$3 per inbox per month\./)).toBeInTheDocument();
    expect(screen.getByText("Minimum 6 inboxes")).toBeInTheDocument();
    expect(screen.getByText("No payment today")).toBeInTheDocument();
    for (const item of [
      "Inboxes created on Google Workspace or Microsoft 365",
      "SPF, DKIM and DMARC set up on every domain",
      "Sender names set up the way you choose",
      "Ready to connect to your sending platform",
      "A short warm-up guide with your login details",
    ]) {
      expect(screen.getByText(item)).toBeInTheDocument();
    }
    expect(screen.queryByText(/profile photo/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("Inboxes are ready within 2 business days after payment.").length).toBe(2);
    expect(screen.getByText("Why a minimum of 6 inboxes?")).toBeInTheDocument();
    expect(
      screen.getByText("Yes, a one-time $25 per order. It covers creating the inboxes, DNS records and sender names."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Turn on warm-up in your sending platform and let it run for 2 to 3 weeks/)).toBeInTheDocument();
    expect(screen.getByText(/Tell us before your next billing date/)).toBeInTheDocument();
    expect(screen.getByTestId("order-request-note")).toHaveTextContent(ORDER_REQUEST_NOTE);
  });

  it("does not sell the ReachInbox workspace", async () => {
    await renderPage();
    expect(screen.queryByText("ReachInbox workspace")).not.toBeInTheDocument();
    expect(screen.queryByText("$29")).not.toBeInTheDocument();
  });

  it("starts at the minimum and updates the summary live", async () => {
    const user = userEvent.setup();
    await renderPage();
    expect(screen.getByLabelText("Google Workspace inboxes")).toHaveValue(5);
    // 5 inboxes: ceil(5/4) = 2, clamped to the only allowed count, 1 (2 domains would be 2.5 inboxes each).
    expect(screen.getByLabelText("Number of domains")).toHaveValue(1);
    expect(screen.getByText(/For 5 inboxes we suggest 1 domain\./)).toBeInTheDocument();
    expect(summary().getByText("$12.50/month")).toBeInTheDocument();
    expect(summary().getByText("$14/year")).toBeInTheDocument();
    expect(summary().getByText("$20")).toBeInTheDocument();
    expect(summary().getByText("$46.50")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Google Workspace inboxes"));
    await user.type(screen.getByLabelText("Google Workspace inboxes"), "6");
    await user.clear(screen.getByLabelText("Microsoft 365 inboxes"));
    await user.type(screen.getByLabelText("Microsoft 365 inboxes"), "6");
    // 12 inboxes: suggested ceil(12/4) = 3, range 3 to 4.
    expect(screen.getByLabelText("Number of domains")).toHaveValue(3);
    expect(screen.getByText(/For 12 inboxes we suggest 3, and you can pick 3 to 4\./)).toBeInTheDocument();
    expect(summary().getByText("$30/month")).toBeInTheDocument();
    expect(summary().getByText("$42/year")).toBeInTheDocument();
    expect(summary().getByText("$92")).toBeInTheDocument();
  });

  it("switches to their own domains, with no domain charge", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByLabelText(/I'll use my own domains/));
    expect(screen.queryByLabelText("Number of domains")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Your domain names, one per line")).toBeInTheDocument();
    expect(screen.getByText(/list at least 1 domain\. We recommend 3 to 5 inboxes per domain\./)).toBeInTheDocument();
    expect(summary().getByText("No charge")).toBeInTheDocument();
    expect(summary().getByText("$32.50")).toBeInTheDocument();
  });

  it("shows rule and field errors without sending", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    await renderPage();
    await user.clear(screen.getByLabelText("Google Workspace inboxes"));
    await user.type(screen.getByLabelText("Google Workspace inboxes"), "501");
    await user.click(screen.getByRole("button", { name: "Send order request" }));
    expect(screen.getByText("For larger orders, book a call")).toBeInTheDocument();
    expect(screen.getByText("Enter your full name")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the order and shows the reference", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true, reference: "MO-7F3K2Q" }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    await renderPage();
    await user.type(screen.getByLabelText("Name"), "Sam Lee");
    await user.type(screen.getByLabelText("Email"), "sam@acme.com");
    await user.type(screen.getByLabelText("Company"), "Acme");
    await user.type(screen.getByLabelText("Website"), "acme.com");
    await user.type(screen.getByLabelText("Sender names (optional)"), "Sam Lee");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Send order request" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Your reference is MO-7F3K2Q"));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/mailbox-order");
    expect(JSON.parse(init.body as string)).toMatchObject({
      googleInboxes: 5,
      microsoftInboxes: 0,
      domainChoice: "buy",
      domainCount: 1,
      name: "Sam Lee",
      email: "sam@acme.com",
      senderNames: "Sam Lee",
      privacyConsent: true,
      honeypot: "",
    });
  });
});

describe("links to the order page", () => {
  it("the infrastructure pricing section has an Order inboxes button", () => {
    render(<InfrastructurePricingSection infrastructure={INFRASTRUCTURE_DEFAULT} workspaceAvailable />);
    expect(screen.getByRole("link", { name: "Order inboxes" })).toHaveAttribute("href", MAILBOX_ORDER_HREF);
  });

  it("the footer's Services column links it, the header nav does not", () => {
    render(<SiteFooter />);
    const services = screen.getByRole("navigation", { name: "Services" });
    expect(within(services).getByRole("link", { name: "Order Inboxes" })).toHaveAttribute("href", "/cold-email-inboxes");
    const navHrefs = NAV_ITEMS.flatMap((item) => (item.type === "link" ? [item.href] : item.items.map((link) => link.href)));
    expect(navHrefs).not.toContain("/cold-email-inboxes");
  });
});
