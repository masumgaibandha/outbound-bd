import { describe, expect, it } from "vitest";

import { FOUNDER_STATS_DEFAULTS } from "@/components/public/founder-stats";
import {
  FOUNDER_STATS_DEFAULT,
  FOUNDER_STATS_FIELDS,
  FOUNDER_STATS_KEYS,
  combinedProjectsLabel,
  combinedProjectsTotal,
  directProjectsLabel,
  fiverrSummaryLabel,
  founderStatsContentSchema,
  founderStatsList,
  upworkJobSuccessLabel,
  yearsOfExperience,
  yearsOfExperienceLabel,
} from "@/lib/site-content/founder-stats";

const DEC_2026 = new Date("2026-12-07T00:00:00Z");

/** The founder-stats document as the first version of the block saved it in production. */
const LEGACY_SAVED_DOCUMENT = {
  yearsOfExperience: "10+",
  upworkJobs: "276",
  upworkHours: "22,000+",
  upworkJobSuccess: "100%",
};

describe("founder-stats defaults", () => {
  it("hold the figures the founder supplied", () => {
    expect(FOUNDER_STATS_DEFAULT).toEqual({
      upworkJobs: 245,
      upworkHours: "22,000+",
      upworkJobSuccess: "100%",
      upworkTopRated: true,
      fiverrCompletedOrders: 128,
      fiverrLevel: "Level 2 Seller",
      fiverrRating: "4.9",
      fiverrReviews: 66,
      directProjects: 50,
      experienceStart: "2014-10",
      upworkProfileUrl: "https://www.upwork.com/freelancers/~01a5eccfaf40a8a065?viewMode=1",
      fiverrProfileUrl: "https://www.fiverr.com/expertlead",
    });
    expect(FOUNDER_STATS_DEFAULT).toEqual(FOUNDER_STATS_DEFAULTS);
    expect(founderStatsContentSchema.parse(FOUNDER_STATS_DEFAULT)).toEqual(FOUNDER_STATS_DEFAULT);
  });

  it("never stores years of experience or the combined total", () => {
    expect(FOUNDER_STATS_KEYS).not.toContain("yearsOfExperience");
    expect(FOUNDER_STATS_KEYS.some((key) => /combined|total/i.test(key))).toBe(false);
  });

  it("never publishes an earnings figure or calls Fiverr Top Rated", () => {
    const rendered = JSON.stringify(FOUNDER_STATS_DEFAULT).toLowerCase();
    expect(rendered).not.toContain("earn");
    expect(rendered).not.toContain("$");
    expect(fiverrSummaryLabel(FOUNDER_STATS_DEFAULT)).toBe("Level 2 Seller · 4.9★");
  });

  it("has one editor field per schema key", () => {
    expect(FOUNDER_STATS_FIELDS.map((field) => field.name).sort()).toEqual([...FOUNDER_STATS_KEYS].sort());
  });
});

describe("derived figures", () => {
  it("calculates years of experience from the start month", () => {
    expect(yearsOfExperienceLabel(FOUNDER_STATS_DEFAULT, DEC_2026)).toBe("12+");
    expect(yearsOfExperience("2014-10", new Date("2026-09-30T00:00:00Z"))).toBe(11);
    expect(yearsOfExperience("2014-10", new Date("2026-10-01T00:00:00Z"))).toBe(12);
    expect(yearsOfExperience("2030-01", DEC_2026)).toBe(0);
  });

  it("adds the three counts and rounds down to the nearest 10", () => {
    expect(combinedProjectsTotal(FOUNDER_STATS_DEFAULT)).toBe(423);
    expect(combinedProjectsLabel(FOUNDER_STATS_DEFAULT)).toBe("420+");
    expect(combinedProjectsLabel({ upworkJobs: 1000, fiverrCompletedOrders: 129, directProjects: 0 })).toBe("1,120+");
    expect(combinedProjectsLabel({ upworkJobs: 240, fiverrCompletedOrders: 130, directProjects: 50 })).toBe("420+");
  });

  it("labels direct projects, Job Success and the stats strip", () => {
    expect(directProjectsLabel(FOUNDER_STATS_DEFAULT)).toBe("50+");
    expect(upworkJobSuccessLabel(FOUNDER_STATS_DEFAULT)).toBe("100% Job Success");
    expect(founderStatsList(FOUNDER_STATS_DEFAULT, DEC_2026)).toEqual([
      { value: "12+", label: "Years of outreach experience" },
      { value: "420+", label: "Projects completed (Upwork, Fiverr and direct clients)" },
      { value: "22,000+", label: "Upwork hours" },
    ]);
  });
});

describe("founderStatsContentSchema", () => {
  it("parses the old saved production document and fills the new fields from the defaults", () => {
    const parsed = founderStatsContentSchema.parse(LEGACY_SAVED_DOCUMENT);
    expect(parsed).toEqual({ ...FOUNDER_STATS_DEFAULT, upworkJobs: 276 });
    expect(parsed).not.toHaveProperty("yearsOfExperience");
  });

  it("accepts form strings: counts with commas, the checkbox and trimmed text", () => {
    const parsed = founderStatsContentSchema.parse({
      ...FOUNDER_STATS_DEFAULT,
      upworkJobs: " 1,245 ",
      fiverrCompletedOrders: "130",
      upworkTopRated: "false",
      fiverrLevel: " Top Rated Seller ",
      fiverrRating: "5.0",
      experienceStart: "2014-09",
      fiverrProfileUrl: "https://fiverr.com/expertlead",
    });
    expect(parsed).toMatchObject({
      upworkJobs: 1245,
      fiverrCompletedOrders: 130,
      upworkTopRated: false,
      fiverrLevel: "Top Rated Seller",
      fiverrRating: "5.0",
      experienceStart: "2014-09",
    });
    expect(founderStatsContentSchema.parse({ ...FOUNDER_STATS_DEFAULT, upworkTopRated: "on" }).upworkTopRated).toBe(true);
  });

  it.each([
    ["empty count", { upworkJobs: "" }],
    ["words", { upworkJobs: "lots" }],
    ["a negative count", { directProjects: -1 }],
    ["a fraction", { fiverrReviews: "6.5" }],
    ["a dash", { upworkHours: "22,000-23,000" }],
    ["markup", { upworkJobs: "<b>1</b>" }],
    ["too long", { upworkHours: "1".repeat(21) }],
    ["percent over 100", { upworkJobSuccess: "101%" }],
    ["percent without %", { upworkJobSuccess: "100" }],
    ["a rating over 5", { fiverrRating: "5.1" }],
    ["an empty level", { fiverrLevel: " " }],
    ["a bad month", { experienceStart: "2014-13" }],
    ["a future month", { experienceStart: "2099-01" }],
    ["another host for Upwork", { upworkProfileUrl: "https://evil.example/upwork.com" }],
    ["a look-alike host", { upworkProfileUrl: "https://upwork.com.evil.example/x" }],
    ["http", { fiverrProfileUrl: "http://www.fiverr.com/expertlead" }],
    ["Fiverr on the Upwork field", { upworkProfileUrl: "https://www.fiverr.com/expertlead" }],
    ["a javascript link", { fiverrProfileUrl: "javascript:alert(1)" }],
    ["unknown field", { earnings: "$100K+" }],
  ])("rejects %s", (_name, override) => {
    expect(founderStatsContentSchema.safeParse({ ...FOUNDER_STATS_DEFAULT, ...override }).success).toBe(false);
  });

  it("rejects anything that isn't an object", () => {
    expect(founderStatsContentSchema.safeParse(null).success).toBe(false);
    expect(founderStatsContentSchema.safeParse("276").success).toBe(false);
  });
});
