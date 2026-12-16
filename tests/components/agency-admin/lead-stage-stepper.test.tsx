// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const changeStatusAction = vi.hoisted(() => vi.fn(async () => ({ ok: true, message: "Stage updated." })));
vi.mock("@/app/admin/(panel)/leads/actions", () => ({ changeStatusAction }));

import { LeadStageStepper } from "@/components/admin/leads/lead-stage-stepper";
import { RailSection } from "@/components/admin/ui/rail-section";

afterEach(() => {
  changeStatusAction.mockClear();
  window.location.hash = "";
});

function submittedStatus(): string | null {
  const calls = changeStatusAction.mock.calls as unknown as [string, unknown, FormData][];
  const formData = calls.at(-1)?.[2];
  return formData ? String(formData.get("status")) : null;
}

describe("LeadStageStepper", () => {
  it("shows the open stages in order with the current one marked, then Won and Lost", () => {
    render(<LeadStageStepper id="lead-1" currentStatus="REPLIED" />);
    const form = screen.getByRole("form", { name: "Stage" });
    const buttons = within(form)
      .getAllByRole("button")
      .map((button) => button.textContent?.replace(/\d|\(done\)/g, "").trim());
    expect(buttons).toEqual(["New", "Contacted", "Replied", "Call booked", "Proposal sent", "Won", "Lost"]);
    const current = within(form).getByRole("button", { name: /Replied/ });
    expect(current).toHaveAttribute("aria-current", "step");
    expect(current).toBeDisabled();
    expect(within(form).getByRole("button", { name: /^New.*done/ })).toBeEnabled();
  });

  it("moves to an open stage at once", async () => {
    render(<LeadStageStepper id="lead-1" currentStatus="NEW" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Call booked/ }));
    });
    expect(changeStatusAction).toHaveBeenCalledTimes(1);
    expect((changeStatusAction.mock.calls as unknown as [string][])[0][0]).toBe("lead-1");
    expect(submittedStatus()).toBe("CALL_BOOKED");
  });

  it("asks before marking a lead Won, and Cancel changes nothing", async () => {
    render(<LeadStageStepper id="lead-1" currentStatus="PROPOSAL_SENT" />);
    fireEvent.click(screen.getByRole("button", { name: /^Won$/ }));
    expect(changeStatusAction).not.toHaveBeenCalled();

    const confirm = screen.getByRole("group", { name: "Mark this lead Won?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("group", { name: "Mark this lead Won?" })).toBeNull();
    expect(changeStatusAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^Won$/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Mark as Won" }));
    });
    expect(submittedStatus()).toBe("WON");
  });

  it("asks before marking a lead Lost too", async () => {
    render(<LeadStageStepper id="lead-1" currentStatus="CONTACTED" />);
    fireEvent.click(screen.getByRole("button", { name: /^Lost$/ }));
    expect(screen.getByRole("group", { name: "Mark this lead Lost?" })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Mark as Lost" }));
    });
    expect(submittedStatus()).toBe("LOST");
  });
});

describe("RailSection", () => {
  it("keeps its content in the page, folded below lg until opened, always shown from lg", () => {
    render(
      <RailSection title="Tags" summary="Inbox order">
        <p>Tag list</p>
      </RailSection>,
    );
    const toggle = screen.getByRole("button", { name: /Tags/ });
    const content = document.getElementById(toggle.getAttribute("aria-controls") ?? "");
    expect(screen.getByText("Tag list")).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(content?.className).toContain("max-lg:hidden");
    expect(content?.className).toContain("lg:block");
    expect(screen.getByText("Inbox order")).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(content?.className).not.toContain("max-lg:hidden");
  });

  it("unfolds when a quick action links to it", () => {
    render(
      <RailSection title="Follow-up" id="follow-up">
        <p>Date</p>
      </RailSection>,
    );
    const toggle = screen.getByRole("button", { name: /Follow-up/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    act(() => {
      window.location.hash = "#follow-up";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });
});
