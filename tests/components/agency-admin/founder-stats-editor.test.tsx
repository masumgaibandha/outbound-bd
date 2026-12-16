// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const saveMock = vi.hoisted(() => vi.fn());
const resetMock = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/(panel)/content/actions", () => ({
  saveFounderStatsAction: saveMock,
  resetSiteContentAction: resetMock,
}));

import { FounderStatsEditor } from "@/components/admin/content/founder-stats-editor";
import { FOUNDER_STATS_DEFAULT } from "@/lib/site-content/founder-stats";

function renderEditor(overrides: Partial<Parameters<typeof FounderStatsEditor>[0]> = {}) {
  return render(
    <FounderStatsEditor
      initialValues={FOUNDER_STATS_DEFAULT}
      defaults={FOUNDER_STATS_DEFAULT}
      initialVersion={0}
      initiallyEdited={false}
      paths={["/"]}
      {...overrides}
    />,
  );
}

afterEach(() => {
  saveMock.mockReset();
  resetMock.mockReset();
  vi.restoreAllMocks();
});

describe("FounderStatsEditor", () => {
  it("previews the combined total and years live, and sends the checkbox as false when cleared", async () => {
    const user = userEvent.setup();
    saveMock.mockResolvedValue({ ok: false, message: "Fix the highlighted fields, then save again.", fieldErrors: {} });
    renderEditor();

    expect(screen.getByTestId("preview-combined")).toHaveTextContent("420+");
    expect(screen.getByText("245 + 128 + 50 = 423, rounded down to the nearest 10")).toBeInTheDocument();
    const direct = screen.getByLabelText("Direct client projects");
    await user.clear(direct);
    await user.type(direct, "60");
    expect(screen.getByTestId("preview-combined")).toHaveTextContent("430+");

    const start = screen.getByLabelText("Outreach work started");
    await user.clear(start);
    await user.type(start, "2010-01");
    expect(screen.getByTestId("preview-years")).toHaveTextContent(/^\d+\+$/);

    await user.click(screen.getByLabelText("Top Rated on Upwork"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    const sent = saveMock.mock.calls[0][0] as FormData;
    expect(sent.get("upworkTopRated")).toBe("false");
    expect(sent.get("directProjects")).toBe("60");
    expect(sent.get("fiverrProfileUrl")).toBe("https://www.fiverr.com/expertlead");
  });

  it("sends the typed values with the loaded version, then moves to the saved version", async () => {
    const user = userEvent.setup();
    const saved = { ...FOUNDER_STATS_DEFAULT, upworkJobs: 301 };
    saveMock.mockResolvedValue({ ok: true, message: "Saved. The live pages now show these values.", version: 1, values: saved });
    renderEditor();

    const jobs = screen.getByLabelText("Upwork jobs");
    await user.clear(jobs);
    await user.type(jobs, "301");
    expect(screen.getByText(/470\+ projects completed · Top Rated on Upwork · 100% Job Success · Fiverr Level 2 Seller · 4\.9★/)).toBeInTheDocument();
    expect(screen.getByTestId("preview-combined")).toHaveTextContent("470+");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved. The live pages now show these values.");
    const sent = saveMock.mock.calls[0][0] as FormData;
    expect(sent.get("upworkJobs")).toBe("301");
    expect(sent.get("version")).toBe("0");
    expect(document.querySelector('input[name="version"]')).toHaveValue("1");
    expect(screen.getByLabelText("Upwork jobs")).toHaveValue("301");
    expect(screen.getByText("Saved version 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeEnabled();
  });

  it("keeps what was typed and shows field errors when the save is rejected", async () => {
    const user = userEvent.setup();
    saveMock.mockResolvedValue({
      ok: false,
      message: "Fix the highlighted fields, then save again.",
      fieldErrors: { upworkJobs: "Enter a whole number, such as 245" },
    });
    renderEditor();

    const jobs = screen.getByLabelText("Upwork jobs");
    await user.clear(jobs);
    await user.type(jobs, "lots");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Fix the highlighted fields");
    expect(jobs).toHaveValue("lots");
    expect(jobs).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter a whole number, such as 245")).toBeInTheDocument();
    expect(screen.getByTestId("preview-combined")).toHaveTextContent("Check the counts");
  });

  it("shows the conflict message and keeps the old version", async () => {
    const user = userEvent.setup();
    saveMock.mockResolvedValue({ ok: false, message: "Someone saved this content after you opened the page. Reload to see the latest values, then make your change again." });
    renderEditor({ initialVersion: 3, initiallyEdited: true });

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/Someone saved this content/);
    expect(document.querySelector('input[name="version"]')).toHaveValue("3");
  });

  it("resets only after confirmation, with the loaded version, and shows the defaults", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    resetMock.mockResolvedValue({
      ok: true,
      message: "Reset. The live pages now show the built-in defaults.",
      version: 0,
      values: FOUNDER_STATS_DEFAULT,
    });
    renderEditor({ initialValues: { ...FOUNDER_STATS_DEFAULT, upworkJobs: 301 }, initialVersion: 2, initiallyEdited: true });

    await user.click(screen.getByRole("button", { name: "Reset to default" }));
    expect(resetMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Reset to default" }));
    await waitFor(() => expect(resetMock).toHaveBeenCalledWith("founder-stats", 2));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole("status")).toHaveTextContent("Reset.");
    expect(screen.getByLabelText("Upwork jobs")).toHaveValue(String(FOUNDER_STATS_DEFAULT.upworkJobs));
    expect(screen.getByText("Showing defaults")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeDisabled();
  });
});
