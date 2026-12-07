import { describe, expect, it } from "vitest";

import {
  countSpfLookups,
  findDmarcRecords,
  findSpfRecords,
  isDkimKeyRecord,
  joinTxtChunks,
  parseDmarc,
  parseSpf,
} from "@/lib/tools/deliverability/records";
import { scoreSections, type SectionResult } from "@/lib/tools/deliverability/result";

describe("SPF parsing", () => {
  it("finds SPF records among other TXT records", () => {
    const txt = joinTxtChunks([["v=spf1 include:_spf.google.com ", "~all"], ["google-site-verification=abc"], ["v=spf10 nope"]]);
    expect(findSpfRecords(txt)).toEqual(["v=spf1 include:_spf.google.com ~all"]);
  });

  it("counts lookup terms and reads the all qualifier", () => {
    const parsed = parseSpf("v=spf1 a mx ip4:1.2.3.4 include:_spf.google.com exists:%{i}.x.com ptr -all");
    expect(parsed.lookupTerms).toBe(5);
    expect(parsed.follow).toEqual(["_spf.google.com"]);
    expect(parsed.allQualifier).toBe("-");
    expect(parseSpf("v=spf1 include:a.com").allQualifier).toBeUndefined();
    expect(parseSpf("v=spf1 +all").allQualifier).toBe("+");
    expect(parseSpf("v=spf1 all").allQualifier).toBe("+");
    expect(parseSpf("v=spf1 ?all").allQualifier).toBe("?");
  });

  it("counts redirect as a lookup and follows it", () => {
    const parsed = parseSpf("v=spf1 redirect=_spf.example.com");
    expect(parsed).toMatchObject({ lookupTerms: 1, follow: ["_spf.example.com"], hasRedirect: true });
  });

  it("adds up lookups through nested includes, skipping loops", async () => {
    const records: Record<string, string> = {
      "a.com": "v=spf1 include:b.com include:c.com ~all",
      "b.com": "v=spf1 ip4:1.1.1.1 include:a.com ~all",
      "c.com": "v=spf1 a mx ~all",
    };
    const fetchSpf = async (domain: string) => ({ record: records[domain] });
    // root: 1 include (a.com) -> a.com: 2 -> b.com: 1 (a.com already visited) -> c.com: 2
    await expect(countSpfLookups("v=spf1 include:a.com ~all", fetchSpf)).resolves.toEqual({ count: 6, incomplete: false });
  });

  it("stops once over the limit and flags timed out includes", async () => {
    const many = `v=spf1 ${Array.from({ length: 12 }, (_, i) => `include:d${i}.com`).join(" ")} ~all`;
    const result = await countSpfLookups(many, async () => ({ record: "v=spf1 ~all" }));
    expect(result.count).toBeGreaterThan(10);
    await expect(countSpfLookups("v=spf1 include:slow.com ~all", async () => ({ timedOut: true }))).resolves.toEqual({
      count: 1,
      incomplete: true,
    });
  });
});

describe("DMARC parsing", () => {
  it("finds and parses DMARC records", () => {
    const records = findDmarcRecords(["v=DMARC1; p=reject; rua=mailto:d@acme.com", "something else"]);
    expect(records).toHaveLength(1);
    expect(parseDmarc(records[0])).toEqual({ policy: "reject", rua: "mailto:d@acme.com" });
    expect(parseDmarc("v=DMARC1; p=None")).toEqual({ policy: "none", rua: undefined });
  });
});

describe("DKIM records", () => {
  it("needs a non-empty public key", () => {
    expect(isDkimKeyRecord("v=DKIM1; k=rsa; p=MIIBIjANBgkq")).toBe(true);
    expect(isDkimKeyRecord("v=DKIM1; k=rsa; p=")).toBe(false);
    expect(isDkimKeyRecord("v=DKIM1; k=rsa")).toBe(false);
  });
});

describe("scoreSections", () => {
  function section(key: SectionResult["key"], status: SectionResult["status"]): SectionResult {
    return { key, name: key, status, summary: "", details: [] };
  }

  it("weights SPF 25, DMARC 25, DKIM 20, MX 15, blocklists 15", () => {
    expect(
      scoreSections([
        section("spf", "pass"),
        section("dmarc", "pass"),
        section("dkim", "pass"),
        section("mx", "pass"),
        section("blocklists", "pass"),
      ]),
    ).toBe(100);
    expect(
      scoreSections([
        section("spf", "fail"),
        section("dmarc", "partial"),
        section("dkim", "pass"),
        section("mx", "pass"),
        section("blocklists", "pass"),
      ]),
    ).toBe(Math.round(12.5 + 20 + 15 + 15));
  });

  it("scales over the sections that were checked", () => {
    // Blocklists not checked: 85 points possible.
    expect(
      scoreSections([
        section("spf", "pass"),
        section("dmarc", "partial"),
        section("dkim", "partial"),
        section("mx", "pass"),
        section("blocklists", "not-checked"),
      ]),
    ).toBe(Math.round(((25 + 12.5 + 10 + 15) / 85) * 100));
    expect(scoreSections([section("spf", "timed-out"), section("blocklists", "not-checked")])).toBeNull();
  });
});
