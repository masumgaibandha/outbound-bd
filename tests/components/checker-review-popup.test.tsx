// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHECKER_POPUP_DELAY_MS, CheckerReviewPopup } from "@/components/public/checker-review-popup";
import { STRATEGY_CALL_HREF } from "@/components/public/site-config";
import { CHECKER_POPUP_STORAGE_KEY } from "@/lib/tools/checker-review-schema";

function setPointer(desktop: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: desktop,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function waitThirtySeconds() {
  act(() => {
    vi.advanceTimersByTime(CHECKER_POPUP_DELAY_MS);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  window.localStorage.clear();
  window.history.replaceState(null, "", "/tools/email-deliverability-checker");
  setPointer(true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("CheckerReviewPopup", () => {
  it("renders nothing on load and opens after 30 seconds", () => {
    render(<CheckerReviewPopup />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(CHECKER_POPUP_DELAY_MS - 1);
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    const dialog = screen.getByRole("dialog", { name: "Want a second pair of eyes on your setup?" });
    expect(within(dialog).getByText("Send me your domain. I'll review it and email you what to fix. Free.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Get my free review" })).toBeInTheDocument();
    const call = within(dialog).getByRole("link", { name: "Or book a call" });
    expect(call).toHaveAttribute("href", STRATEGY_CALL_HREF);
    expect(call).toHaveAttribute("target", "_blank");
    expect(within(dialog).getByText(/By submitting, you agree to our/)).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy-policy#free-tools");
    expect(within(dialog).getByLabelText("Email")).toHaveFocus();
    expect(window.localStorage.getItem(CHECKER_POPUP_STORAGE_KEY)).toBe("shown");
  });

  it("opens on desktop exit intent (mouse leaves through the top)", () => {
    render(<CheckerReviewPopup />);
    fireEvent.mouseOut(document, { clientY: 0, relatedTarget: null });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("ignores exit intent on touch devices and waits for the timer", () => {
    setPointer(false);
    render(<CheckerReviewPopup />);
    fireEvent.mouseOut(document, { clientY: 0, relatedTarget: null });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    waitThirtySeconds();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it.each(["shown", "closed", "submitted"])("never opens once localStorage says %s", (value) => {
    window.localStorage.setItem(CHECKER_POPUP_STORAGE_KEY, value);
    render(<CheckerReviewPopup />);
    fireEvent.mouseOut(document, { clientY: 0, relatedTarget: null });
    waitThirtySeconds();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("still works when localStorage throws", () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<CheckerReviewPopup />);
    waitThirtySeconds();
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    getItem.mockRestore();
    setItem.mockRestore();
  });

  it("closes with the X button and remembers it", () => {
    render(<CheckerReviewPopup />);
    waitThirtySeconds();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(window.localStorage.getItem(CHECKER_POPUP_STORAGE_KEY)).toBe("closed");
  });

  it("closes with Escape and remembers it", () => {
    render(<CheckerReviewPopup />);
    waitThirtySeconds();
    fireEvent.keyDown(screen.getByLabelText("Email"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(window.localStorage.getItem(CHECKER_POPUP_STORAGE_KEY)).toBe("closed");
  });

  it("keeps Tab focus inside the dialog", () => {
    render(<CheckerReviewPopup />);
    waitThirtySeconds();
    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "Close" });
    const call = within(dialog).getByRole("link", { name: "Or book a call" });

    call.focus();
    fireEvent.keyDown(call, { key: "Tab" });
    expect(close).toHaveFocus();

    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(call).toHaveFocus();
  });

  it("prefills the domain they already checked", () => {
    window.history.replaceState(null, "", "/tools/email-deliverability-checker?domain=acme.com");
    render(<CheckerReviewPopup />);
    waitThirtySeconds();
    expect(screen.getByLabelText("Domain")).toHaveValue("acme.com");
  });

  it("shows field errors without sending anything", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<CheckerReviewPopup />);
    waitThirtySeconds();
    fireEvent.click(screen.getByRole("button", { name: "Get my free review" }));
    expect(screen.getByText("Enter your work email")).toBeInTheDocument();
    expect(screen.getByText("Enter a domain, such as yourcompany.com")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("submits email and domain, thanks them and remembers it", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<CheckerReviewPopup />);
    waitThirtySeconds();

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "sam@acme.com" } });
    fireEvent.change(screen.getByLabelText("Domain"), { target: { value: "www.acme.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Get my free review" }));

    vi.useRealTimers();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Thanks. I'll review acme.com"));
    expect(fetchMock).toHaveBeenCalledWith("/api/tools/checker-review", expect.objectContaining({ method: "POST" }));
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ email: "sam@acme.com", domain: "acme.com", honeypot: "" });
    expect(window.localStorage.getItem(CHECKER_POPUP_STORAGE_KEY)).toBe("submitted");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(window.localStorage.getItem(CHECKER_POPUP_STORAGE_KEY)).toBe("submitted");
  });
});
