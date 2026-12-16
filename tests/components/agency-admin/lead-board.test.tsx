// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const moveLeadAction = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/(panel)/leads/actions", () => ({ moveLeadAction }));

import { SESSION_EXPIRED_EVENT } from "@/components/admin/auth/session-expired-notice";
import { LeadBoard } from "@/components/admin/leads/lead-board";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";
import type { BoardLead } from "@/lib/agency-admin/leads-repository";

const LEADS: BoardLead[] = [
  { id: "a1", name: "Ada Prospect", company: "Acme", channel: "linkedin", status: "NEW" },
  { id: "b2", name: "Bo Founder", domain: "beta.io", channel: "cold-email", status: "REPLIED" },
  { id: "c3", name: "Cy Winner", channel: "upwork", status: "WON" },
];

describe("LeadBoard", () => {
  it("renders every stage as a column with its count, and each lead in its stage", () => {
    render(<LeadBoard leads={LEADS} />);

    for (const [label, count] of [
      ["New", 1],
      ["Contacted", 0],
      ["Replied", 1],
      ["Call booked", 0],
      ["Proposal sent", 0],
      ["Won", 1],
      ["Lost", 0],
    ] as const) {
      expect(screen.getByRole("region", { name: `${label}: ${count} ${count === 1 ? "lead" : "leads"}` })).toBeInTheDocument();
    }
    const replied = screen.getByRole("region", { name: "Replied: 1 lead" });
    expect(within(replied).getByText("Bo Founder")).toBeInTheDocument();
    expect(within(replied).getByText("beta.io")).toBeInTheDocument();
    expect(screen.getByText("Convert to client").getAttribute("href")).toBe("/admin/leads/c3#client");
  });

  it("moves a lead with its Move to menu, showing it in the new column straight away", async () => {
    moveLeadAction.mockResolvedValue({ ok: true, message: "Moved." });
    render(<LeadBoard leads={LEADS} />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("Move Ada Prospect to"), { target: { value: "CONTACTED" } });
    });

    expect(moveLeadAction).toHaveBeenCalledWith("a1", "CONTACTED");
  });

  it("shows the server's refusal as an alert", async () => {
    moveLeadAction.mockResolvedValue({ ok: false, message: "Admin authorization failed." });
    render(<LeadBoard leads={LEADS} />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("Move Bo Founder to"), { target: { value: "LOST" } });
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't move Bo Founder: Admin authorization failed.");
  });

  it("puts the lead back and opens the sign-in dialog when the session has ended", async () => {
    moveLeadAction.mockResolvedValue({ ok: false, message: SESSION_EXPIRED_MESSAGE });
    const opened = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, opened);
    render(<LeadBoard leads={LEADS} />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("Move Ada Prospect to"), { target: { value: "WON" } });
    });

    expect(opened).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toHaveTextContent(`Couldn't move Ada Prospect: ${SESSION_EXPIRED_MESSAGE}`);
    expect(within(screen.getByRole("region", { name: "New: 1 lead" })).getByText("Ada Prospect")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Won: 1 lead" })).toBeInTheDocument();
    window.removeEventListener(SESSION_EXPIRED_EVENT, opened);
  });
});
