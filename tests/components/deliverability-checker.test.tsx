// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The report form reads the site key when its module loads.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "test-site-key";
});

// A stand-in widget that hands over a token straight away.
vi.mock("@/components/masterclass/TurnstileWidget", () => ({
  TurnstileWidget: ({ onToken, action }: { onToken: (token: string) => void; action?: string }) => {
    useEffect(() => onToken("tok"), [onToken]);
    return <div data-testid="turnstile" data-action={action} />;
  },
}));

import EmailDeliverabilityCheckerPage, { metadata } from "@/app/(public)/tools/email-deliverability-checker/page";
import { AUDIT_CTA_LABEL } from "@/components/public/deliverability-checker";
import { STRATEGY_CALL_HREF } from "@/components/public/site-config";
import type { DeliverabilityResult } from "@/lib/tools/deliverability/result";

const RESULT: DeliverabilityResult = {
  domain: "acme.com",
  checkedAt: "2026-12-07T10:00:00.000Z",
  score: 64,
  domainFound: true,
  sections: [
    { key: "spf", name: "SPF", status: "fail", points: 0, summary: "No SPF record found.", details: [], fix: "Add a TXT record on acme.com." },
    {
      key: "dmarc",
      name: "DMARC",
      status: "pass",
      points: 20,
      summary: "DMARC is enforced (p=reject).",
      details: ["v=DMARC1; p=reject"],
      tip: "Add rua=mailto:dmarc@acme.com to your DMARC record.",
    },
    { key: "dkim", name: "DKIM", status: "partial", points: 10, summary: "Not found on common selectors.", details: [], fix: "Turn on DKIM." },
    { key: "mx", name: "MX (mail server)", status: "timed-out", summary: "Timed out: your DNS didn't answer in time.", details: [], fix: "Run it again." },
    {
      key: "blocklists",
      name: "Blocklists",
      status: "not-checked",
      summary: "Not checked here, run it on check.spamhaus.org.",
      details: [],
      link: { label: "check.spamhaus.org", href: "https://check.spamhaus.org/" },
    },
  ],
};

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("Email Deliverability Checker page", () => {
  it("has an SEO title, description and canonical", () => {
    expect(metadata.title).toEqual({ absolute: "Free Email Deliverability Checker: Test SPF, DKIM, DMARC and MX | Outbound BD" });
    expect(metadata.description).toMatch(/SPF, DKIM, DMARC and MX/);
    expect(metadata.alternates?.canonical).toBe("/tools/email-deliverability-checker");
    render(<EmailDeliverabilityCheckerPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Email Deliverability Checker" })).toBeInTheDocument();
  });

  it("fills the field from ?domain= and runs the check on load, normalized the same way", async () => {
    window.history.replaceState(null, "", "/tools/email-deliverability-checker?domain=https%3A%2F%2Fwww.Acme.com%2Fabout");
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, resultId: "R".repeat(22), result: RESULT, cached: false }));
    render(<EmailDeliverabilityCheckerPage />);

    expect(screen.getByLabelText("Your domain")).toHaveValue("https://www.Acme.com/about");
    await screen.findByTestId("deliverability-results");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/tools/deliverability-check");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ domain: "acme.com" });
    // The address now names the domain that was checked.
    expect(window.location.search).toBe("?domain=acme.com");
  });

  it("shows the validation message for a bad ?domain= and never calls the API", async () => {
    window.history.replaceState(null, "", "/tools/email-deliverability-checker?domain=127.0.0.1");
    render(<EmailDeliverabilityCheckerPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("not an IP address");
    expect(screen.getByLabelText("Your domain")).toHaveValue("127.0.0.1");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does nothing on load without ?domain=", async () => {
    render(<EmailDeliverabilityCheckerPage />);
    await Promise.resolve();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("checks input in the browser before calling the API", async () => {
    const user = userEvent.setup();
    render(<EmailDeliverabilityCheckerPage />);
    await user.type(screen.getByLabelText("Your domain"), "localhost");
    await user.click(screen.getByRole("button", { name: "Check my domain" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("public domain");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the score, every section with its fix, the blocklist link and the audit CTA", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, resultId: "R".repeat(22), result: RESULT, cached: false }));
    const user = userEvent.setup();
    render(<EmailDeliverabilityCheckerPage />);
    await user.type(screen.getByLabelText("Your domain"), "https://www.acme.com/about");
    await user.click(screen.getByRole("button", { name: "Check my domain" }));

    const results = await screen.findByTestId("deliverability-results");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ domain: "acme.com" });
    expect(within(results).getByTestId("deliverability-score")).toHaveTextContent("64/100");
    expect(within(screen.getByTestId("section-spf")).getByText("Fail")).toBeInTheDocument();
    expect(within(screen.getByTestId("section-spf")).getByText("Add a TXT record on acme.com.")).toBeInTheDocument();
    expect(within(results).queryByText(/earns half/)).not.toBeInTheDocument();
    expect(within(results).getByText(/a small gap costs a few points/)).toBeInTheDocument();
    expect(within(screen.getByTestId("section-spf")).getByText("0 of 25 points")).toBeInTheDocument();
    const dmarc = screen.getByTestId("section-dmarc");
    expect(within(dmarc).queryByText("How to fix it")).not.toBeInTheDocument();
    expect(within(dmarc).getByText("Pass, with a tip")).toBeInTheDocument();
    expect(within(dmarc).getByText("20 of 25 points")).toBeInTheDocument();
    expect(within(dmarc).getByText("Add rua=mailto:dmarc@acme.com to your DMARC record.")).toBeInTheDocument();
    expect(within(screen.getByTestId("section-dkim")).getByText("10 of 20 points")).toBeInTheDocument();
    expect(within(screen.getByTestId("section-mx")).queryByText(/points/)).not.toBeInTheDocument();
    expect(within(screen.getByTestId("section-mx")).getByText("Timed out")).toBeInTheDocument();
    expect(within(screen.getByTestId("section-blocklists")).getByRole("link", { name: /check\.spamhaus\.org/ })).toHaveAttribute(
      "href",
      "https://check.spamhaus.org/",
    );

    const cta = screen.getByTestId("audit-cta");
    expect(within(cta).getByRole("heading", { name: AUDIT_CTA_LABEL })).toBeInTheDocument();
    expect(within(cta).getByRole("link", { name: /Book a free 15-minute audit/ })).toHaveAttribute("href", STRATEGY_CALL_HREF);
  });

  it("asks for name, email and Turnstile for the PDF, with marketing consent optional and unticked", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ ok: true, resultId: "R".repeat(22), result: RESULT, cached: false }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    const user = userEvent.setup();
    render(<EmailDeliverabilityCheckerPage />);
    await user.type(screen.getByLabelText("Your domain"), "acme.com");
    await user.click(screen.getByRole("button", { name: "Check my domain" }));
    await screen.findByTestId("deliverability-results");

    expect(screen.getByTestId("turnstile")).toHaveAttribute("data-action", "deliverability_report");
    const consent = screen.getByRole("checkbox", { name: /cold email tips/ });
    expect(consent).not.toBeChecked();

    await user.type(screen.getByLabelText(/^Name/), "Rina Owner");
    await user.type(screen.getByLabelText(/^Email/), "rina@brightco.com");
    await user.click(screen.getByRole("button", { name: "Email me the PDF" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toBe("/api/tools/deliverability-report");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      resultId: "R".repeat(22),
      name: "Rina Owner",
      email: "rina@brightco.com",
      marketingConsent: false,
      turnstileToken: "tok",
    });
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Check your inbox, the report is on its way");
    expect(status).toHaveTextContent("rina@brightco.com");
    expect(screen.queryByRole("link", { name: /Download/ })).not.toBeInTheDocument();
  });

  it("shows the error and keeps the form when the report email can't be sent", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ ok: true, resultId: "R".repeat(22), result: RESULT, cached: false }))
      .mockResolvedValueOnce(
        jsonResponse({ ok: false, message: "We couldn't send your report just now. Please try again in a few minutes." }, 502),
      );
    const user = userEvent.setup();
    render(<EmailDeliverabilityCheckerPage />);
    await user.type(screen.getByLabelText("Your domain"), "acme.com");
    await user.click(screen.getByRole("button", { name: "Check my domain" }));
    await screen.findByTestId("deliverability-results");
    await user.type(screen.getByLabelText(/^Name/), "Rina Owner");
    await user.type(screen.getByLabelText(/^Email/), "rina@brightco.com");
    await user.click(screen.getByRole("button", { name: "Email me the PDF" }));
    expect(await screen.findByText(/couldn't send your report/)).toBeInTheDocument();
    expect(screen.queryByText(/Check your inbox/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Email me the PDF" })).toBeInTheDocument();
  });
});
