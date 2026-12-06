// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const saveMock = vi.hoisted(() => vi.fn());
const resetMock = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/content/actions", () => ({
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
  it("sends the typed values with the loaded version, then moves to the saved version", async () => {
    const user = userEvent.setup();
    const saved = { ...FOUNDER_STATS_DEFAULT, upworkJobs: "301" };
    saveMock.mockResolvedValue({ ok: true, message: "Saved. The live pages now show these values.", version: 1, values: saved });
    renderEditor();

    const jobs = screen.getByLabelText("Upwork jobs");
    await user.clear(jobs);
    await user.type(jobs, "301");
    expect(screen.getByText(/Top Rated on Upwork · 100% Job Success · 301 jobs/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved. The live pages now show these values.");
    const sent = saveMock.mock.calls[0][0] as FormData;
    expect(sent.get("upworkJobs")).toBe("301");
    expect(sent.get("version")).toBe("0");
    expect(document.querySelector('input[name="version"]')).toHaveValue("1");
    expect(screen.getByText("Saved version 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeEnabled();
  });

  it("keeps what was typed and shows field errors when the save is rejected", async () => {
    const user = userEvent.setup();
    saveMock.mockResolvedValue({
      ok: false,
      message: "Fix the highlighted fields, then save again.",
      fieldErrors: { upworkJobs: "Use a number such as 276, 22,000+ or 10+" },
    });
    renderEditor();

    const jobs = screen.getByLabelText("Upwork jobs");
    await user.clear(jobs);
    await user.type(jobs, "lots");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Fix the highlighted fields");
    expect(jobs).toHaveValue("lots");
    expect(jobs).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Use a number such as 276, 22,000+ or 10+")).toBeInTheDocument();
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
    renderEditor({ initialValues: { ...FOUNDER_STATS_DEFAULT, upworkJobs: "301" }, initialVersion: 2, initiallyEdited: true });

    await user.click(screen.getByRole("button", { name: "Reset to default" }));
    expect(resetMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Reset to default" }));
    await waitFor(() => expect(resetMock).toHaveBeenCalledWith("founder-stats", 2));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole("status")).toHaveTextContent("Reset.");
    expect(screen.getByLabelText("Upwork jobs")).toHaveValue(FOUNDER_STATS_DEFAULT.upworkJobs);
    expect(screen.getByText("Showing defaults")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeDisabled();
  });
});
