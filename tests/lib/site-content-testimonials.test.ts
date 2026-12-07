import { describe, expect, it } from "vitest";

import { testimonials } from "@/components/public/testimonials-data";
import {
  TESTIMONIALS_DEFAULT,
  pickTestimonials,
  testimonialsContentSchema,
  visibleTestimonials,
  type TestimonialItem,
} from "@/lib/site-content/testimonials";

const items = (): TestimonialItem[] => TESTIMONIALS_DEFAULT.items.map((item) => ({ ...item }));

describe("testimonials block", () => {
  it("defaults to exactly what testimonials-data.ts says, all visible", () => {
    expect(visibleTestimonials(TESTIMONIALS_DEFAULT)).toEqual(testimonials);
    expect(TESTIMONIALS_DEFAULT.items.every((item) => !item.hidden)).toBe(true);
    expect(testimonialsContentSchema.parse(TESTIMONIALS_DEFAULT)).toEqual(TESTIMONIALS_DEFAULT);
  });

  it("keeps the saved order and edits, trims text, and leaves hidden ones off the site", () => {
    const saved = items().reverse();
    saved[0] = { ...saved[0], quote: `  ${saved[0].quote}  `, verifiedFiveStar: false };
    saved[1] = { ...saved[1], hidden: true };
    const parsed = testimonialsContentSchema.parse({ items: saved });

    expect(parsed.items.map((item) => item.id)).toEqual(saved.map((item) => item.id));
    const visible = visibleTestimonials(parsed);
    expect(visible).toHaveLength(testimonials.length - 1);
    expect(visible.map((t) => t.id)).not.toContain(saved[1].id);
    expect(visible[0].quote).toBe(saved[0].quote.trim());
    expect(visible[0]).not.toHaveProperty("rating");
  });

  it("shows stars only for verified 5-star reviews", () => {
    const saved = items().map((item) => ({ ...item, verifiedFiveStar: item.id === "fiverr-technical-detail" }));
    const visible = visibleTestimonials(testimonialsContentSchema.parse({ items: saved }));
    expect(visible.filter((t) => t.rating === 5).map((t) => t.id)).toEqual(["fiverr-technical-detail"]);
  });

  it("drops ids the code no longer has and appends testimonials added to the code since the save", () => {
    const [first, ...rest] = items();
    const parsed = testimonialsContentSchema.parse({ items: [...rest, { ...first, id: "deleted-from-code" }] });
    expect(parsed.items.map((item) => item.id)).toEqual([...rest.map((item) => item.id), first.id]);
    expect(parsed.items.at(-1)).toEqual(first);
  });

  it.each([
    ["an empty quote", (list: TestimonialItem[]) => (list[0].quote = "   ")],
    ["an empty context", (list: TestimonialItem[]) => (list[0].context = "")],
    ["an unknown source", (list: TestimonialItem[]) => ((list[0] as { source: string }).source = "LinkedIn")],
    ["a duplicate id", (list: TestimonialItem[]) => list.push({ ...list[0] })],
    ["an extra field", (list: TestimonialItem[]) => Object.assign(list[0], { name: "Client name" })],
    ["a quote over the limit", (list: TestimonialItem[]) => (list[0].quote = "x".repeat(2_001))],
  ])("rejects %s", (_name, mutate) => {
    const list = items();
    mutate(list);
    expect(testimonialsContentSchema.safeParse({ items: list }).success).toBe(false);
  });

  it("picks featured testimonials in the given order, skipping hidden ones", () => {
    const visible = visibleTestimonials(TESTIMONIALS_DEFAULT);
    expect(pickTestimonials(visible, ["upwork-sixth-project", "missing", "fiverr-repeat-client"]).map((t) => t.id)).toEqual([
      "upwork-sixth-project",
      "fiverr-repeat-client",
    ]);
  });
});

describe("Fiverr reviews checked on fiverr.com/expertlead (2026-12-07)", () => {
  it("are in the defaults verbatim, visible and 5 stars", async () => {
    const { TESTIMONIALS_DEFAULT: defaults } = await import("@/lib/site-content/testimonials");
    const expected: Record<string, string> = {
      "fiverr-technical-detail": "Masum was very good to work with. He provided us with many technical details we could not have received without his knowledge and experience.",
      "fiverr-campaigns-live-quickly": "Excellent work! He clearly knows his stuff and guided me through every step. The setup was smooth and efficient. My campaigns were live quickly, and results followed soon after.",
      "fiverr-best-sellers": "He delivered exactly what we needed. The entire experience was smooth and professional. Truly one of the best sellers we’ve worked with on Fiverr. Will definitely come back again.",
      "fiverr-on-time-real-skill": "Masum was great to work with. He communicated clearly, delivered everything on time, and showed real skill in his work. We’re happy with the results and hope to work again soon.",
      "fiverr-repeat-client": "Excellent experience working together. Communication was clear, delivery was on time, and the quality of work met expectations.",
    };
    for (const [id, quote] of Object.entries(expected)) {
      const item = defaults.items.find((entry) => entry.id === id);
      expect(item, id).toMatchObject({ source: "Fiverr", verifiedFiveStar: true, hidden: false });
      expect(item!.quote.startsWith(quote), id).toBe(true);
    }
  });
});
