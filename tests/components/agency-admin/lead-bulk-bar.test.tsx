// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const bulkChangeStageAction = vi.hoisted(() => vi.fn());
const bulkDeleteLeadsAction = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/(panel)/leads/actions", () => ({ bulkChangeStageAction, bulkDeleteLeadsAction }));

import { LeadBulkBar } from "@/components/admin/leads/lead-bulk-bar";
import { SelectAllCheckbox } from "@/components/admin/ui/select-all";

function Harness({ convertedIds }: { convertedIds?: string[] }) {
  return (
    <>
      <LeadBulkBar formId="bulk" totalCount={3} convertedIds={convertedIds} />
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
  bulkDeleteLeadsAction.mockReset();
  bulkDeleteLeadsAction.mockResolvedValue({ ok: true, message: "2 leads deleted." });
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

  it("asks in a dialog before deleting, and Cancel deletes nothing", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select a" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select b" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    const dialog = screen.getByRole("alertdialog", { name: "Delete 2 leads?" });
    expect(dialog).toHaveTextContent(
      "This permanently deletes 2 leads and their notes, timeline and order history. This can't be undone.",
    );
    // Cancel has focus, so Enter never deletes by accident.
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(bulkDeleteLeadsAction).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("button", { name: "Delete 2 leads" });
    expect(confirm.className).toContain("bg-action");
    await userEvent.click(confirm);
    expect(bulkDeleteLeadsAction).toHaveBeenCalledWith(["a", "b"]);
    expect(await screen.findByText("2 leads deleted.")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("checkbox", { name: "Select a" })).not.toBeChecked();
  });

  it("says which selected leads are skipped because they became clients", async () => {
    render(<Harness convertedIds={["c"]} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    const dialog = screen.getByRole("alertdialog", { name: "Delete 2 leads?" });
    expect(dialog).toHaveTextContent("1 of the selected leads was converted to a client and will be skipped.");
  });

  it("offers only Close when every selected lead became a client", async () => {
    render(<Harness convertedIds={["c"]} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select c" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    const dialog = screen.getByRole("alertdialog", { name: "This lead can't be deleted" });
    expect(dialog).toHaveTextContent("This lead was converted to a client, so it can't be deleted.");
    expect(screen.queryByRole("button", { name: /Delete 1 lead/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(bulkDeleteLeadsAction).not.toHaveBeenCalled();
  });

  it("keeps the dialog open with the reason when the server refuses", async () => {
    bulkDeleteLeadsAction.mockResolvedValue({ ok: false, message: "None of the selected leads exist any more." });
    render(<Harness />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select a" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete 1 lead" }));

    expect(await screen.findByRole("alertdialog")).toHaveTextContent("None of the selected leads exist any more.");
  });
});
