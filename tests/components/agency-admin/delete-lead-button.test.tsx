// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const deleteLeadAction = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/(panel)/leads/actions", () => ({ deleteLeadAction }));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin/leads/abc" }));

import { DeleteLeadButton } from "@/components/admin/leads/delete-lead-button";
import { PageHeader } from "@/components/admin/ui/page-header";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";

function renderLeadHeader(clientId: string | null = null) {
  return render(<PageHeader title="Sam Prospect" moreActions={<DeleteLeadButton id="lead-1" clientId={clientId} />} />);
}

beforeEach(() => {
  deleteLeadAction.mockReset();
});

describe("Delete lead on the lead page", () => {
  it("sits in the header's More menu at every width, not on the row", () => {
    renderLeadHeader();
    const more = screen.getByRole("button", { name: "More actions" });
    expect(more.className).not.toContain("sm:hidden");
    const menu = document.getElementById(more.getAttribute("aria-controls") ?? "");
    expect(menu!.className.split(" ")).toContain("hidden");
    expect(menu?.className).not.toContain("sm:contents");
    expect(within(menu!).getByRole("button", { name: "Delete lead" })).toBeInTheDocument();

    fireEvent.click(more);
    expect(menu!.className.split(" ")).toContain("flex");
    expect(menu!.className.split(" ")).not.toContain("hidden");
  });

  it("confirms in a dialog with a terracotta button before deleting", async () => {
    deleteLeadAction.mockResolvedValue({ ok: false, message: SESSION_EXPIRED_MESSAGE });
    renderLeadHeader();
    await userEvent.click(screen.getByRole("button", { name: "More actions" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete lead" }));

    const dialog = screen.getByRole("alertdialog", { name: "Delete 1 lead?" });
    expect(dialog).toHaveTextContent(
      "This permanently deletes 1 lead and its notes, timeline and order history. This can't be undone.",
    );
    expect(deleteLeadAction).not.toHaveBeenCalled();

    const confirm = within(dialog).getByRole("button", { name: "Delete 1 lead" });
    expect(confirm.className).toContain("bg-action");
    await userEvent.click(confirm);
    expect(deleteLeadAction).toHaveBeenCalledWith("lead-1");
    // A refusal (here an ended session) stays in the dialog, with Sign in again.
    expect(await within(dialog).findByRole("button", { name: "Sign in again" })).toBeInTheDocument();
  });

  it("Escape closes the dialog without deleting", async () => {
    renderLeadHeader();
    await userEvent.click(screen.getByRole("button", { name: "More actions" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete lead" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(deleteLeadAction).not.toHaveBeenCalled();
  });

  it("explains why a converted lead can't be deleted and links its client", async () => {
    renderLeadHeader("client-9");
    await userEvent.click(screen.getByRole("button", { name: "More actions" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete lead" }));

    const dialog = screen.getByRole("alertdialog", { name: "This lead can't be deleted" });
    expect(dialog).toHaveTextContent("This lead was converted to a client, so it can't be deleted.");
    expect(within(dialog).getByRole("link", { name: "Open the client" })).toHaveAttribute(
      "href",
      "/admin/clients/client-9",
    );
    expect(within(dialog).queryByRole("button", { name: /^Delete/ })).toBeNull();
  });
});
