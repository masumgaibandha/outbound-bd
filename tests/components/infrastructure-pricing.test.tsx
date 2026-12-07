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

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const getSiteContentMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/get-site-content", () => ({ getSiteContent: getSiteContentMock }));

import PricingPage from "@/app/(public)/pricing/page";
import ServicePage from "@/app/(public)/services/[slug]/page";
import {
  INFRASTRUCTURE_DEFAULT,
  exampleMonthlyCents,
  infrastructureContentSchema,
  infrastructureExampleLine,
  type InfrastructureContent,
} from "@/lib/site-content/infrastructure";
import { SITE_CONTENT_REGISTRY, type SiteContentKey } from "@/lib/site-content/registry";

const EDITED: InfrastructureContent = {
  ...INFRASTRUCTURE_DEFAULT,
  inboxPriceCents: 300,
  inboxMinimum: 8,
  domainPricePerYearCents: 1600,
  workspacePriceCents: 3900,
  workspaceActiveLeads: 7500,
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
    key === "infrastructure" ? EDITED : SITE_CONTENT_REGISTRY[key].defaults,
  );
  vi.stubGlobal("IntersectionObserver", NoopIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("infrastructure content", () => {
  it("defaults to the agreed prices and the $54 example", () => {
    expect(INFRASTRUCTURE_DEFAULT).toMatchObject({
      inboxPriceCents: 250,
      inboxMinimum: 5,
      domainPricePerYearCents: 1400,
      workspacePriceCents: 2900,
      workspaceActiveLeads: 5000,
    });
    expect(exampleMonthlyCents(INFRASTRUCTURE_DEFAULT)).toBe(5400);
    expect(infrastructureExampleLine(INFRASTRUCTURE_DEFAULT)).toBe(
      "10 inboxes + workspace = $54/month, plus domains",
    );
  });

  it("rejects unknown keys and floats", () => {
    expect(infrastructureContentSchema.safeParse({ ...INFRASTRUCTURE_DEFAULT, extra: 1 }).success).toBe(false);
    expect(infrastructureContentSchema.safeParse({ ...INFRASTRUCTURE_DEFAULT, workspacePriceCents: 29.5 }).success).toBe(false);
  });
});

describe("pages read infrastructure from the content store", () => {
  it("/pricing shows the edited inbox, domain and workspace prices and the example", async () => {
    render(await PricingPage());
    expect(getSiteContentMock).toHaveBeenCalledWith("infrastructure");
    const section = screen.getByTestId("infrastructure-pricing");
    expect(within(section).getByText("$3")).toBeInTheDocument();
    expect(within(section).getByText("Minimum 8 inboxes")).toBeInTheDocument();
    expect(within(section).getByText("$16")).toBeInTheDocument();
    expect(within(section).getByText("Or bring your own domains")).toBeInTheDocument();
    expect(within(section).getByText("$39")).toBeInTheDocument();
    expect(within(section).getByText("Up to 7,500 active leads")).toBeInTheDocument();
    expect(within(section).getByText("Available only as an add-on with any Outbound BD service.")).toBeInTheDocument();
    expect(screen.getByTestId("infrastructure-example-line")).toHaveTextContent(
      "10 inboxes + workspace = $69/month, plus domains",
    );
    expect(screen.getByRole("link", { name: "Ask about infrastructure" })).toHaveAttribute(
      "href",
      "/contact?service=email-infrastructure",
    );
  });

  it("shows on the cold email outreach service page only", async () => {
    const { unmount } = render(await ServicePage({ params: Promise.resolve({ slug: "cold-email-outreach" }) }));
    expect(screen.getByTestId("infrastructure-pricing")).toBeInTheDocument();
    unmount();
    getSiteContentMock.mockClear();

    render(await ServicePage({ params: Promise.resolve({ slug: "linkedin-outreach" }) }));
    expect(screen.queryByTestId("infrastructure-pricing")).not.toBeInTheDocument();
    expect(getSiteContentMock).not.toHaveBeenCalledWith("infrastructure");
  });
});

describe("workspace add-on availability", () => {
  it("offers the add-on while it is open", async () => {
    render(await PricingPage());
    expect(within(screen.getByTestId("workspace-addon")).getByText("Add-on")).toBeInTheDocument();
    expect(screen.queryByTestId("workspace-waitlist")).not.toBeInTheDocument();
  });

  it("shows the waitlist when paused, keeps inboxes and domains, and posts a signup", async () => {
    getSiteContentMock.mockImplementation(async (key: SiteContentKey) =>
      key === "infrastructure" ? { ...EDITED, addonPaused: true } : SITE_CONTENT_REGISTRY[key].defaults,
    );
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    render(await PricingPage());
    const card = screen.getByTestId("workspace-addon");
    expect(within(card).getByText("Currently full, join the waitlist")).toBeInTheDocument();
    expect(within(screen.getByTestId("infrastructure-pricing")).getByText("Minimum 8 inboxes")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(within(card).getByRole("button", { name: "Join the waitlist" }));
    expect(await within(card).findByText("Enter your company name")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(within(card).getByLabelText("Name"), "Rina Owner");
    await user.type(within(card).getByLabelText("Work email"), "rina@brightco.com");
    await user.type(within(card).getByLabelText("Company"), "Brightco");
    await user.click(within(card).getByRole("button", { name: "Join the waitlist" }));

    await waitFor(() => expect(within(card).getByText(/on the waitlist/)).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith("/api/workspace-waitlist", expect.objectContaining({ method: "POST" }));
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body).toMatchObject({ name: "Rina Owner", email: "rina@brightco.com", company: "Brightco", honeypot: "" });
  });
});
