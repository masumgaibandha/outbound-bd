// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const saveMock = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/(panel)/content/actions", () => ({
  saveTestimonialsAction: saveMock,
  resetSiteContentAction: vi.fn(),
}));

import { TestimonialsEditor } from "@/components/admin/content/testimonials-editor";
import { TESTIMONIALS_DEFAULT, type TestimonialsContent } from "@/lib/site-content/testimonials";

function renderEditor() {
  return render(
    <TestimonialsEditor
      initialValues={TESTIMONIALS_DEFAULT}
      initialVersion={2}
      initiallyEdited
      paths={["/testimonials"]}
      featuredOn={{ "upwork-cold-email-campaigns": ["Home and founder page", "/agencies"] }}
    />,
  );
}

function sentContent(): { version: string; content: TestimonialsContent } {
  const formData = saveMock.mock.calls.at(-1)![0] as FormData;
  return { version: String(formData.get("version")), content: JSON.parse(String(formData.get("content"))) };
}

afterEach(() => {
  saveMock.mockReset();
});

describe("TestimonialsEditor", () => {
  it("shows the verbatim rule, each testimonial's fields, and where it is featured", () => {
    renderEditor();
    expect(screen.getByText(/Quotes must be verbatim/)).toBeInTheDocument();
    const first = screen.getByRole("listitem", { name: "Testimonial 1" });
    expect(within(first).getByText("upwork-cold-email-campaigns")).toBeInTheDocument();
    expect(within(first).getByText("Featured: Home and founder page")).toBeInTheDocument();
    expect(within(first).getByText("Featured: /agencies")).toBeInTheDocument();
    expect(within(first).getByLabelText("Source")).toHaveValue("Upwork");
    expect(within(first).getByRole("option", { name: "Fiverr" })).toBeInTheDocument();
    expect(within(first).getAllByRole("option")).toHaveLength(2);
    expect(within(first).getByLabelText(/Verified 5★/)).toBeChecked();
    expect(within(first).getByRole("button", { name: "Move testimonial 1 up" })).toBeDisabled();
    expect(screen.getByText(`${TESTIMONIALS_DEFAULT.items.length} of ${TESTIMONIALS_DEFAULT.items.length} shown on the site, in this order.`)).toBeInTheDocument();
  });

  it("sends edits, order and hidden flags as JSON with the loaded version", async () => {
    const user = userEvent.setup();
    saveMock.mockImplementation(async (formData: FormData) => ({
      ok: true,
      message: "Saved. The live pages now show these values.",
      version: 3,
      values: JSON.parse(String(formData.get("content"))),
    }));
    renderEditor();

    const [firstId, secondId] = TESTIMONIALS_DEFAULT.items.map((item) => item.id);
    await user.click(screen.getByRole("button", { name: "Move testimonial 1 down" }));
    const second = screen.getByRole("listitem", { name: "Testimonial 2" });
    await user.click(within(second).getByLabelText("Hide from the site"));
    const first = screen.getByRole("listitem", { name: "Testimonial 1" });
    await user.selectOptions(within(first).getByLabelText("Source"), "Upwork");
    await user.click(within(first).getByLabelText(/Verified 5★/));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    const { version, content } = sentContent();
    expect(version).toBe("2");
    expect(content.items.map((item) => item.id).slice(0, 2)).toEqual([secondId, firstId]);
    // The checkbox toggles whatever the default was.
    const secondDefault = TESTIMONIALS_DEFAULT.items.find((item) => item.id === secondId)!;
    expect(content.items[0]).toMatchObject({ id: secondId, source: "Upwork", verifiedFiveStar: !secondDefault.verifiedFiveStar });
    expect(content.items[1]).toMatchObject({ id: firstId, hidden: true });
    expect(screen.getByText("Saved version 3")).toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: "Testimonial 2" })).getByText("Hidden")).toBeInTheDocument();
  });

  it("shows a field error on the right testimonial and keeps the typed text", async () => {
    const user = userEvent.setup();
    saveMock.mockResolvedValue({
      ok: false,
      message: "Fix the highlighted fields, then save again.",
      fieldErrors: { "items.1.quote": "Enter the quote" },
    });
    renderEditor();

    const second = screen.getByRole("listitem", { name: "Testimonial 2" });
    await user.clear(within(second).getByLabelText("Quote"));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await within(second).findByText("Enter the quote")).toBeInTheDocument();
    expect(within(second).getByLabelText("Quote")).toHaveValue("");
    expect(within(second).getByLabelText("Quote")).toHaveAttribute("aria-invalid", "true");
  });
});
