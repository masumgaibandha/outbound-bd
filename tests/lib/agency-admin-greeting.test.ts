import { describe, expect, it } from "vitest";

import { dhakaGreeting, formatDhakaLongDate } from "@/lib/agency-admin/greeting";
import { dhakaHour, lastNDhakaDayKeys } from "@/lib/agency-admin/timezone";

describe("dhakaGreeting", () => {
  it.each([
    ["2026-09-09T23:00:00Z", "Good morning"], // 05:00 Dhaka
    ["2026-09-10T05:59:00Z", "Good morning"], // 11:59
    ["2026-09-10T06:00:00Z", "Good afternoon"], // 12:00
    ["2026-09-10T10:59:00Z", "Good afternoon"], // 16:59
    ["2026-09-10T11:00:00Z", "Good evening"], // 17:00
    ["2026-09-10T20:00:00Z", "Good evening"], // 02:00 the next Dhaka day
  ])("%s is %s in Dhaka", (instant, greeting) => {
    expect(dhakaGreeting(new Date(instant))).toBe(greeting);
  });
});

describe("Dhaka day helpers", () => {
  it("reads the hour and the long date in Dhaka, not the server's zone", () => {
    const instant = new Date("2026-12-15T19:30:00Z"); // 01:30 on December 16 in Dhaka
    expect(dhakaHour(instant)).toBe(1);
    expect(formatDhakaLongDate(instant)).toBe("Wednesday, December 16, 2026");
  });

  it("lists the last 7 Dhaka days, oldest first, today last, across a month end", () => {
    expect(lastNDhakaDayKeys(7, new Date("2026-10-02T20:00:00Z"))).toEqual([
      "2026-09-27",
      "2026-09-28",
      "2026-09-29",
      "2026-09-30",
      "2026-10-01",
      "2026-10-02",
      "2026-10-03",
    ]);
  });
});
