import { describe, expect, it } from "vitest";

import { ADMIN_NAV, activeNavHref, navSectionFor } from "@/components/admin/nav-config";

describe("admin nav config", () => {
  it("groups the nav as Today, Pipeline, Orders, Revenue and Growth", () => {
    expect(ADMIN_NAV.map((group) => group.label)).toEqual([null, "Pipeline", "Orders", "Revenue", "Growth"]);
  });

  it("keeps the lead board, import and new lead under Leads", () => {
    for (const path of ["/admin/leads/board", "/admin/leads/import", "/admin/leads/new", "/admin/leads/64b0"]) {
      expect(activeNavHref(path)).toBe("/admin/leads");
      expect(navSectionFor(path)).toBe("Pipeline");
    }
  });

  it("names the group for every page, and Account for the account page", () => {
    expect(navSectionFor("/admin")).toBe("Today");
    expect(navSectionFor("/admin/follow-ups")).toBe("Pipeline");
    expect(navSectionFor("/admin/inbox-orders")).toBe("Orders");
    expect(navSectionFor("/admin/payments/new")).toBe("Revenue");
    expect(navSectionFor("/admin/content/pricing")).toBe("Growth");
    expect(navSectionFor("/admin/reports")).toBe("Growth");
    expect(navSectionFor("/admin/account")).toBe("Account");
    expect(navSectionFor(null)).toBeNull();
  });

  it("only lights Today on Today itself, so the mobile More tab lights for the rest", () => {
    expect(activeNavHref("/admin/reports", ["/admin", "/admin/leads"])).toBeNull();
    expect(activeNavHref("/admin", ["/admin", "/admin/leads"])).toBe("/admin");
  });
});
