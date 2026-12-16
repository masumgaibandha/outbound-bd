// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A plain link: the palette needs no router, it clicks the result's link.
vi.mock("next/link", () => ({
  default: ({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => <a href={href} {...props} />,
}));

import { SESSION_EXPIRED_EVENT } from "@/components/admin/auth/session-expired-notice";
import { CommandPalette } from "@/components/admin/command-palette";

const GROUPS = [
  {
    key: "leads",
    label: "Leads",
    results: [
      { id: "l1", title: "Ada Prospect", subtitle: "Acme", href: "/admin/leads/l1" },
      { id: "l2", title: "Ada Other", href: "/admin/leads/l2" },
    ],
  },
  { key: "orders", label: "Inbox orders", results: [{ id: "o1", title: "MO-ADA222", href: "/admin/leads/l1" }] },
];

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function typeQuery(value: string) {
  fireEvent.change(screen.getByRole("combobox"), { target: { value } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200);
  });
}

describe("CommandPalette", () => {
  it("opens with Ctrl+K and with the Search button, and closes with Escape", () => {
    render(<CommandPalette />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.getByRole("combobox")).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("searches on the server and lists results grouped by type", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ groups: GROUPS }));
    render(<CommandPalette />);
    fireEvent.keyDown(document, { key: "k", metaKey: true });

    await typeQuery("a");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Type at least 2 characters");

    await typeQuery("ada");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/admin/search?q=ada");
    expect(screen.getByRole("group", { name: "Leads" })).toHaveTextContent("Ada Prospect");
    expect(screen.getByRole("group", { name: "Inbox orders" })).toHaveTextContent("MO-ADA222");
    expect(screen.getByRole("status")).toHaveTextContent("3 results.");
  });

  it("moves through results with the arrow keys and opens the active one with Enter", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ groups: GROUPS }));
    let openedHref: string | null | undefined;
    const opened = (event: MouseEvent) => {
      event.preventDefault();
      openedHref = (event.target as HTMLElement).closest("a")?.getAttribute("href");
    };
    document.addEventListener("click", opened);
    render(<CommandPalette />);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await typeQuery("ada");

    const input = screen.getByRole("combobox");
    const options = screen.getAllByRole("option");
    expect(input).toHaveAttribute("aria-activedescendant", options[0].id);
    expect(options[0]).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", options[2].id);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", options[0].id);
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(openedHref).toBe("/admin/leads/l1");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    document.removeEventListener("click", opened);
  });

  it("says when nothing is found", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ groups: [] }));
    render(<CommandPalette />);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    await typeQuery("zzz");
    expect(screen.getByRole("status")).toHaveTextContent('Nothing found for "zzz".');
  });

  it("offers Sign in again when the session has ended", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "Not authorized." }, 401));
    const opened = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, opened);
    render(<CommandPalette />);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    await typeQuery("ada");

    expect(screen.getByRole("status")).toHaveTextContent("Your session has ended.");
    fireEvent.click(screen.getByRole("button", { name: "Sign in again" }));
    expect(opened).toHaveBeenCalledTimes(1);
    window.removeEventListener(SESSION_EXPIRED_EVENT, opened);
  });
});
