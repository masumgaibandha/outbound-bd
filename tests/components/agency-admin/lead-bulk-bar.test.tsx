// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const bulkChangeStageAction = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/(panel)/leads/actions", () => ({ bulkChangeStageAction }));

import { LeadBulkBar } from "@/components/admin/leads/lead-bulk-bar";
import { SelectAllCheckbox } from "@/components/admin/ui/select-all";

function Harness() {
  return (
    <>
      <LeadBulkBar formId="bulk" totalCount={3} />
      <SelectAllCheckbox formId="bulk" name="ids" label="Select all" />
      {["a", "b", "c"].map((id) => (
        <input key={id} type="checkbox" form="bulk" name="ids" value={id} aria-label={`Select ${id}`} />
      ))}
    </>
  );
}

beforeEach(() => {
  bulkChangeStageAction.mockReset();
  bulkChangeStageAction.mockResolvedValue({ ok: true, message: "Done." });
});

describe("LeadBulkBar", () => {
  it("shows the result count until something is selected", async () => {
    render(<Harness />);
    expect(screen.getByRole("form", { name: "Bulk actions" })).toHaveTextContent("3 leads found.");
    await userEvent.click(screen.getByRole("checkbox", { name: "Select a" }));
    expect(screen.getByRole("form", { name: "Bulk actions" })).toHaveTextContent("1 selected");
    expect(screen.getByRole("link", { name: /Export CSV/ })).toHaveAttribute("href", "/admin/leads/export?ids=a");
  });

  it("moves a single lead straight away", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select b" }));
    await userEvent.selectOptions(screen.getByLabelText("New stage for the selected leads"), "WON");
    await userEvent.click(screen.getByRole("button", { name: "Change stage" }));
    expect(bulkChangeStageAction).toHaveBeenCalledWith(["b"], "WON");
    expect(await screen.findByText("Done.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select b" })).not.toBeChecked();
  });

  it("asks before moving more than one lead, and Cancel moves nothing", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    expect(screen.getByRole("form", { name: "Bulk actions" })).toHaveTextContent("3 selected");
    await userEvent.selectOptions(screen.getByLabelText("New stage for the selected leads"), "LOST");
    await userEvent.click(screen.getByRole("button", { name: "Change stage" }));

    expect(bulkChangeStageAction).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Move 3 leads to Lost?");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(bulkChangeStageAction).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Change stage" }));
    await userEvent.click(screen.getByRole("button", { name: "Move 3 leads" }));
    expect(bulkChangeStageAction).toHaveBeenCalledWith(["a", "b", "c"], "LOST");
  });
});
