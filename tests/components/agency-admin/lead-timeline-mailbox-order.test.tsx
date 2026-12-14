// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LeadTimeline } from "@/components/admin/lead-timeline";

describe("LeadTimeline: inbox order entry", () => {
  it("shows the reference in the title and the order as a table, without the raw cents fields", () => {
    render(
      <LeadTimeline
        source="mailbox-order"
        channel="website-form"
        createdAt={new Date("2026-12-14T10:00:00.000Z")}
        activities={[
          {
            id: "a1",
            type: "mailbox-order",
            actor: "website",
            createdAt: new Date("2026-12-14T10:00:00.000Z"),
            changedFields: ["company"],
            details: {
              Reference: "MO-7F3K2Q",
              "Total inboxes": "10",
              Domains: "3 domains bought by us",
              "Monthly total": "$25 per month",
              "Domains per year": "$42 per year",
              "Setup fee": "$20 one-time",
              "First invoice total": "$87",
              "Inbox price used": "$2.50 per inbox per month",
              firstInvoiceCents: "8700",
              monthlyCents: "2500",
            },
          },
        ]}
      />,
    );
    expect(screen.getByText("Requested an inbox order")).toBeInTheDocument();
    expect(screen.getByText("MO-7F3K2Q")).toBeInTheDocument();
    const table = within(screen.getByTestId("mailbox-order-summary"));
    expect(table.getByRole("rowheader", { name: "First invoice total" })).toBeInTheDocument();
    expect(table.getByRole("cell", { name: "$87" })).toBeInTheDocument();
    expect(table.getByRole("cell", { name: "$2.50 per inbox per month" })).toBeInTheDocument();
    expect(table.queryByText("8700")).not.toBeInTheDocument();
    expect(table.queryByText("Reference")).not.toBeInTheDocument();
    expect(screen.getByText("Added to the lead, which had no company yet.")).toBeInTheDocument();
    expect(screen.getByText(/Lead created · Inbox order/)).toBeInTheDocument();
  });
});
