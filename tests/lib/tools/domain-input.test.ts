import { describe, expect, it } from "vitest";

import { normalizeDomainInput } from "@/lib/tools/domain-input";

function domain(raw: unknown) {
  const result = normalizeDomainInput(raw);
  return result.ok ? result.domain : `ERR: ${result.message}`;
}

describe("normalizeDomainInput", () => {
  it.each([
    ["acme.com", "acme.com"],
    ["  ACME.com  ", "acme.com"],
    ["https://www.Acme.com/about?x=1#top", "acme.com"],
    ["http://acme.co.uk:8080/path", "acme.co.uk"],
    ["acme.com.", "acme.com"],
    ["jane@acme.com", "acme.com"],
    ["mailto:jane@acme.com", "acme.com"],
    ["mail.acme.io", "mail.acme.io"],
    ["bücher.de", "xn--bcher-kva.de"],
    ["https://münchen.de/", "xn--mnchen-3ya.de"],
  ])("%s becomes %s", (raw, expected) => {
    expect(domain(raw)).toBe(expected);
  });

  it.each([
    ["", "Enter a domain"],
    [undefined, "Enter a domain"],
    ["   ", "Enter a domain"],
    ["acme", "full domain"],
    ["192.168.1.1", "not an IP"],
    ["http://10.0.0.1/", "not an IP"],
    ["2130706433", "not an IP"],
    ["0x7f.1", "not an IP"],
    ["[::1]", "not an IP"],
    ["2001:db8::1", "not an IP"],
    ["localhost", "public domain"],
    ["printer.local", "public domain"],
    ["db.internal", "public domain"],
    ["1.168.192.in-addr.arpa", "public domain"],
    ["foo.localhost", "public domain"],
    ["acme.123", "doesn't look like a domain"],
    ["-acme.com", "doesn't look like a domain"],
    ["acme-.com", "doesn't look like a domain"],
    ["ac_me.com", "doesn't look like a domain"],
    ["acme..com", "doesn't look like a domain"],
  ])("rejects %j", (raw, message) => {
    expect(domain(raw)).toContain(message);
  });

  it("enforces the 63-character label and 253-character name limits", () => {
    expect(domain(`${"a".repeat(63)}.com`)).toBe(`${"a".repeat(63)}.com`);
    expect(domain(`${"a".repeat(64)}.com`)).toContain("too long");
    const long = Array.from({ length: 5 }, () => "a".repeat(60)).join(".") + ".com";
    expect(long.length).toBeGreaterThan(253);
    expect(domain(long)).toContain("too long");
  });
});
