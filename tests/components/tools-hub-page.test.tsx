// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ToolsPage, { metadata } from "@/app/(public)/tools/page";

class NoopIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", NoopIntersectionObserver);
});

describe("/tools", () => {
  it("links the live checker and marks the other three coming soon", () => {
    render(<ToolsPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Free tools for better cold email" })).toBeInTheDocument();

    const grid = screen.getByTestId("tools-grid");
    const items = within(grid).getAllByRole("listitem");
    expect(items).toHaveLength(4);

    const checker = within(grid).getByRole("link", { name: /Email Deliverability Checker/ });
    expect(checker).toHaveAttribute("href", "/tools/email-deliverability-checker");
    expect(within(checker).getByText("Free, live now")).toBeInTheDocument();

    for (const name of ["Infrastructure Calculator", "Cold Email Copy Grader", "ROI Calculator"]) {
      const card = within(grid).getByRole("heading", { name }).closest("li")!;
      expect(within(card).getByText("Coming soon")).toBeInTheDocument();
      expect(within(card).queryByRole("link")).not.toBeInTheDocument();
    }
  });

  it("has its own canonical and description", () => {
    expect(metadata.alternates?.canonical).toBe("/tools");
    expect(String(metadata.description)).toMatch(/deliverability/);
  });
});
