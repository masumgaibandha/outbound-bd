// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RevenueChart } from "@/components/admin/revenue-chart";

const MONTHS = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];

describe("RevenueChart", () => {
  it("shows a short empty state instead of six $0 bars", () => {
    render(<RevenueChart series={MONTHS.map((month) => ({ month, collectedCents: 0 }))} />);
    expect(screen.getByText("No payments collected in the last 6 months.")).toBeInTheDocument();
    expect(screen.queryByText("Show as table")).not.toBeInTheDocument();
  });

  it("draws the bars once any month has revenue", () => {
    render(<RevenueChart series={MONTHS.map((month, index) => ({ month, collectedCents: index === 5 ? 150_000 : 0 }))} />);
    expect(screen.queryByText(/No payments collected/)).not.toBeInTheDocument();
    expect(screen.getByText("Show as table")).toBeInTheDocument();
    expect(screen.getAllByText("$1,500.00").length).toBeGreaterThan(0);
  });
});

describe("reports breakdown titles", () => {
  it("names the stage card for the selected range, distinct from Today's pipeline card", () => {
    const source = readFileSync(path.resolve(__dirname, "../../../src/app/admin/(panel)/reports/page.tsx"), "utf8");
    expect(source).toContain('title="New leads in this range by stage"');
    const today = readFileSync(path.resolve(__dirname, "../../../src/app/admin/(panel)/page.tsx"), "utf8");
    expect(today).toContain('title="Pipeline by stage"');
  });
});
