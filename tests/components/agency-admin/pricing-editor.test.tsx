// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const saveMock = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/(panel)/content/actions", () => ({
  savePricingAction: saveMock,
  resetSiteContentAction: vi.fn(),
}));

import { PricingEditor } from "@/components/admin/content/pricing-editor";
import { PRICING_DEFAULT, type PricingContent } from "@/lib/site-content/pricing";

function renderEditor() {
  return render(
    <PricingEditor initialValues={PRICING_DEFAULT} initialVersion={0} initiallyEdited={false} paths={["/pricing"]} />,
  );
}

function plan(id: string) {
  return screen.getByRole("group", { name: `Plan ${id}` });
}

function sent(): { version: string; content: PricingContent } {
  const formData = saveMock.mock.calls.at(-1)![0] as FormData;
  return { version: String(formData.get("version")), content: JSON.parse(String(formData.get("content"))) };
}

afterEach(() => {
  saveMock.mockReset();
});

describe("PricingEditor", () => {
  it("shows dollars, one feature per line, and the fixed plans and services", () => {
    renderEditor();
    const launch = plan("launch");
    expect(within(launch).getByLabelText("Name")).toHaveValue("Launch");
    expect(within(launch).getByLabelText("Monthly price ($)")).toHaveValue("500");
    expect(within(launch).getByLabelText("Setup fee ($)")).toHaveValue("500");
    expect(within(launch).getByLabelText("Features")).toHaveValue(PRICING_DEFAULT.plans[0].features.join("\n"));
    expect(screen.getAllByRole("group", { name: /^Plan / })).toHaveLength(3);
    expect(screen.getByRole("group", { name: "Service deliverability-audit" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add|remove|delete/i })).not.toBeInTheDocument();
  });

  it("sends prices as integer cents, lists without blank lines, and Contact for price as null", async () => {
    const user = userEvent.setup();
    saveMock.mockImplementation(async (formData: FormData) => ({
      ok: true,
      message: "Saved. The live pages now show these values.",
      version: 1,
      values: JSON.parse(String(formData.get("content"))),
    }));
    renderEditor();

    const launch = plan("launch");
    await user.clear(within(launch).getByLabelText("Monthly price ($)"));
    await user.type(within(launch).getByLabelText("Monthly price ($)"), "19.99");
    await user.clear(within(launch).getByLabelText("Features"));
    await user.type(within(launch).getByLabelText("Features"), "First{Enter}{Enter}  Second  ");
    await user.click(within(plan("scale")).getByLabelText(/Contact for price/));
    expect(within(plan("scale")).getByLabelText("Monthly price ($)")).toBeDisabled();
    const notes = screen.getByLabelText("Notes under the plans");
    await user.clear(notes);
    await user.type(notes, "Only note");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    const { version, content } = sent();
    expect(version).toBe("0");
    expect(content.plans[0].monthlyPriceCents).toBe(1999);
    expect(content.plans[0].features).toEqual(["First", "Second"]);
    expect(content.plans[2].monthlyPriceCents).toBeNull();
    expect(content.planNotes).toEqual(["Only note"]);
    expect(content.oneTimeOffers).toEqual(PRICING_DEFAULT.oneTimeOffers);
    // Remounted from the saved values.
    expect(within(plan("launch")).getByLabelText("Monthly price ($)")).toHaveValue("19.99");
    expect(screen.getByText("Saved version 1")).toBeInTheDocument();
  });

  it("catches a bad dollar amount before sending anything", async () => {
    const user = userEvent.setup();
    renderEditor();
    const setup = within(plan("growth")).getByLabelText("Setup fee ($)");
    await user.clear(setup);
    await user.type(setup, "1,000");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(saveMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Fix the highlighted prices");
    expect(setup).toHaveAttribute("aria-invalid", "true");
    expect(within(plan("growth")).getByText("Enter a dollar amount such as 500 or 499.99")).toBeInTheDocument();
    expect(setup).toHaveValue("1,000");
  });

  it("shows server field errors under the right field and keeps the draft", async () => {
    const user = userEvent.setup();
    saveMock.mockResolvedValue({
      ok: false,
      message: "Fix the highlighted fields, then save again.",
      fieldErrors: { "plans.1.features.0": "Enter the feature or remove it", plans: "At least one plan needs a monthly price (the site quotes the lowest one)" },
    });
    renderEditor();
    await user.type(within(plan("growth")).getByLabelText("Name"), " Plus");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await within(plan("growth")).findByText("Enter the feature or remove it")).toBeInTheDocument();
    expect(screen.getByText(/At least one plan needs a monthly price/)).toBeInTheDocument();
    expect(within(plan("growth")).getByLabelText("Name")).toHaveValue("Growth Plus");
  });
});
