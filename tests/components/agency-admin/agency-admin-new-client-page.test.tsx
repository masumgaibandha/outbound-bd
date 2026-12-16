// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Every admin page checks the session first (requireAdminPage); that check has its own tests.
vi.mock("@/lib/agency-admin/page-guard", () => ({
  requireAdminPage: async () => ({ actor: "Masum", sessionId: "64b000000000000000000001" }),
}));

// `CreateClientForm` calls `useRouter()` — real in the app's actual router
// context, but RTL renders outside of one, so it needs a stub.
vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/navigation")>();
  return { ...actual, useRouter: () => ({ push: vi.fn() }) };
});

// The suggested monthly price comes from the live pricing block.
const getSiteContentMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/get-site-content", () => ({ getSiteContent: getSiteContentMock }));

import NewClientPage from "@/app/admin/(panel)/clients/new/page";
import { PRICING_DEFAULT, type PricingContent } from "@/lib/site-content/pricing";

beforeEach(() => {
  getSiteContentMock.mockReset();
  getSiteContentMock.mockResolvedValue(PRICING_DEFAULT);
});

function choosePlan(plan: string) {
  fireEvent.change(screen.getByRole("combobox", { name: /^Plan$/ }), { target: { value: plan } });
  return (screen.getByRole("spinbutton", { name: /^Monthly amount/ }) as HTMLInputElement).value;
}

describe("NewClientPage", () => {
  it("renders the create-client form with no prefilled values (a standalone client, no source lead)", async () => {
    render(await NewClientPage());

    expect(screen.getByText("Add client")).toBeInTheDocument();
    const nameInput = screen.getByRole("textbox", { name: /^Name$/ }) as HTMLInputElement;
    expect(nameInput.value).toBe("");
    expect(screen.getByText("Create client")).toBeInTheDocument();
  });

  it("suggests the monthly price from the saved pricing content, not the code constants", async () => {
    const edited: PricingContent = structuredClone(PRICING_DEFAULT);
    edited.plans = edited.plans.map((plan) =>
      plan.id === "growth" ? { ...plan, monthlyPriceCents: 123_456 } : plan,
    );
    getSiteContentMock.mockResolvedValue(edited);

    render(await NewClientPage());

    expect(getSiteContentMock).toHaveBeenCalledWith("pricing");
    expect(choosePlan("GROWTH")).toBe("1234.56");
    expect(choosePlan("CUSTOM")).toBe("");
  });

  it("falls back to the TS default prices when nothing is saved", async () => {
    render(await NewClientPage());

    const launch = PRICING_DEFAULT.plans.find((plan) => plan.id === "launch")!;
    expect(choosePlan("LAUNCH")).toBe((launch.monthlyPriceCents! / 100).toFixed(2));
  });
});
