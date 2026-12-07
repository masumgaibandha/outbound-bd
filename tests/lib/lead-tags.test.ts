import { describe, expect, it } from "vitest";

import { leadsQueryString } from "@/lib/agency-admin/query";
import { parseLeadFilters } from "@/lib/agency-admin/validation";

describe("lead tag filter", () => {
  it("accepts known tags only and keeps them in the query string", () => {
    expect(parseLeadFilters({ tag: "workspace-waitlist" })).toEqual({ tag: "workspace-waitlist" });
    expect(parseLeadFilters({ tag: "made-up" })).toEqual({});
    expect(leadsQueryString({ tag: "workspace-waitlist" })).toBe("tag=workspace-waitlist");
  });
});
