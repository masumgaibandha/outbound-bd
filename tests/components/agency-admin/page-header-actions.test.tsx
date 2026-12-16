// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/leads" }));

import { PageHeader } from "@/components/admin/ui/page-header";
import { ViewTabs } from "@/components/admin/ui/view-tabs";

function renderHeader() {
  return render(
    <PageHeader
      title="Leads"
      views={<nav aria-label="Lead views">Table Board</nav>}
      secondaryActions={
        <>
          <a href="#import">Import</a>
          <a href="#export">Download CSV</a>
        </>
      }
      actions={<a href="#new">Add lead</a>}
    />,
  );
}

describe("PageHeader actions on a phone", () => {
  it("keeps each action in the page once, in the order views, secondary, primary", () => {
    renderHeader();
    const links = screen.getAllByRole("link").map((link) => link.textContent);
    expect(links).toEqual(["Import", "Download CSV", "Add lead"]);
    expect(screen.getByRole("navigation", { name: "Lead views" })).toBeInTheDocument();
  });

  it("folds the secondary actions into a More menu below sm, closed until asked", () => {
    renderHeader();
    const more = screen.getByRole("button", { name: "More actions" });
    expect(more.className).toContain("sm:hidden");
    const menu = document.getElementById(more.getAttribute("aria-controls") ?? "");
    expect(menu).not.toBeNull();
    expect(within(menu!).getByText("Import")).toBeInTheDocument();
    // Hidden below sm while closed; inline (display: contents) from sm up.
    expect(menu!.className).toContain("max-sm:hidden");
    expect(menu!.className).toContain("sm:contents");
    // The primary action is never in the menu.
    expect(within(menu!).queryByText("Add lead")).toBeNull();

    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(menu!.className).toContain("max-sm:flex");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(more).toHaveAttribute("aria-expanded", "false");
  });

  it("closes the menu once an action in it is chosen", () => {
    renderHeader();
    const more = screen.getByRole("button", { name: "More actions" });
    fireEvent.click(more);
    fireEvent.click(screen.getByText("Download CSV"));
    expect(more).toHaveAttribute("aria-expanded", "false");
  });
});

describe("ViewTabs", () => {
  it("scrolls inside its own strip with fades at the edges, and marks the active view", () => {
    const { container } = render(
      <ViewTabs
        label="Saved views"
        tabs={[
          { href: "/admin/leads", label: "Open", count: 5, active: true },
          { href: "/admin/leads?view=all", label: "All", count: 9 },
        ]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Saved views" });
    expect(container.querySelector("[data-view-tabs-scroller]")?.className).toContain("overflow-x-auto");
    expect(nav.querySelector("[data-fade=start]")).toHaveAttribute("aria-hidden", "true");
    expect(nav.querySelector("[data-fade=end]")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("link", { name: /Open/ })).toHaveAttribute("aria-current", "page");
  });
});
