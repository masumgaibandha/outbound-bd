import { describe, expect, it } from "vitest";

import { domainFromEmail, domainFromWebsite, leadDomain } from "@/lib/agency-admin/lead-domain";

describe("lead-domain", () => {
  it("takes the host from a website, with or without a scheme, dropping www and case", () => {
    expect(domainFromWebsite("https://www.Acme.com/about?x=1")).toBe("acme.com");
    expect(domainFromWebsite("acme.co.uk")).toBe("acme.co.uk");
    expect(domainFromWebsite("http://shop.acme.com")).toBe("shop.acme.com");
  });

  it("rejects values that aren't a dotted host", () => {
    expect(domainFromWebsite("")).toBeUndefined();
    expect(domainFromWebsite("localhost")).toBeUndefined();
    expect(domainFromWebsite("not a url at all")).toBeUndefined();
    expect(domainFromWebsite(undefined)).toBeUndefined();
  });

  it("uses an email's domain unless it is a free mailbox", () => {
    expect(domainFromEmail("Sam@Beta.io")).toBe("beta.io");
    expect(domainFromEmail("sam@gmail.com")).toBeUndefined();
    expect(domainFromEmail("sam@OUTLOOK.com")).toBeUndefined();
    expect(domainFromEmail("no-at-sign")).toBeUndefined();
  });

  it("prefers the website over the email", () => {
    expect(leadDomain("https://acme.com", "sam@beta.io")).toBe("acme.com");
    expect(leadDomain("", "sam@beta.io")).toBe("beta.io");
    expect(leadDomain(undefined, "sam@gmail.com")).toBeUndefined();
  });
});
