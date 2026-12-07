import { describe, expect, it } from "vitest";

import { detectDelimiter, parseCsv } from "@/lib/agency-admin/csv-parse";
import { guessMapping, stageFromText } from "@/lib/agency-admin/lead-import";

describe("parseCsv", () => {
  it("reads quoted fields with commas, escaped quotes and line breaks", () => {
    const text = 'Name,Email,Note\r\n"Lee, Sam",sam@acme.com,"Said ""call me""\nnext week"\r\nKim,kim@beta.io,\r\n';
    expect(parseCsv(text)).toEqual([
      ["Name", "Email", "Note"],
      ["Lee, Sam", "sam@acme.com", 'Said "call me"\nnext week'],
      ["Kim", "kim@beta.io", ""],
    ]);
  });

  it("drops a UTF-8 BOM and blank lines, and keeps a last line without a newline", () => {
    expect(parseCsv("﻿Email\n\na@b.co\n   \nc@d.co")).toEqual([["Email"], ["a@b.co"], ["c@d.co"]]);
  });

  it("detects semicolon and tab separated exports from the header line", () => {
    expect(detectDelimiter("Name;Email;Company\nA,B;x@y.co;Z")).toBe(";");
    expect(detectDelimiter("Name\tEmail\n")).toBe("\t");
    expect(detectDelimiter('"A;B",Email\n')).toBe(",");
    expect(parseCsv("Name;Email\nSam;sam@acme.com")).toEqual([
      ["Name", "Email"],
      ["Sam", "sam@acme.com"],
    ]);
  });

  it("returns formula-looking cells as plain text", () => {
    expect(parseCsv('Name\n"=HYPERLINK(""x"")"')).toEqual([["Name"], ['=HYPERLINK("x")']]);
  });
});

describe("guessMapping", () => {
  it("maps common export headers, each column once", () => {
    expect(guessMapping(["First Name", "Last Name", "Work Email", "Company Name", "Company Website", "Status", "Notes"])).toEqual({
      firstName: 0,
      lastName: 1,
      email: 2,
      company: 3,
      website: 4,
      stage: 5,
      note: 6,
    });
    expect(guessMapping(["Email", "E-mail"])).toEqual({ email: 0 });
  });
});

describe("stageFromText", () => {
  it("knows our stage names and a few common synonyms", () => {
    expect(stageFromText("Replied")).toBe("REPLIED");
    expect(stageFromText(" call booked ")).toBe("CALL_BOOKED");
    expect(stageFromText("PROPOSAL_SENT")).toBe("PROPOSAL_SENT");
    expect(stageFromText("Closed won")).toBe("WON");
    expect(stageFromText("Interested")).toBeUndefined();
  });
});
