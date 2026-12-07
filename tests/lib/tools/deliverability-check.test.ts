import { afterEach, describe, expect, it, vi } from "vitest";

import { BLOCKLIST_PROVIDERS } from "@/lib/tools/deliverability/blocklists";
import { runDeliverabilityCheck } from "@/lib/tools/deliverability/check";
import type { DnsClient } from "@/lib/tools/deliverability/dns";
import { SECTION_ORDER, sectionStatusLabel } from "@/lib/tools/deliverability/result";

type Answers = {
  mx?: Record<string, { exchange: string; priority: number }[]>;
  txt?: Record<string, string[]>;
  a?: Record<string, string[]>;
  /** Names whose lookups never answer. */
  hang?: string[];
};

function dnsError(code: string) {
  return Object.assign(new Error(code), { code });
}

function fakeDns({ mx = {}, txt = {}, a = {}, hang = [] }: Answers, nxdomain = false): DnsClient {
  const answer = async <T,>(name: string, table: Record<string, T>): Promise<T> => {
    if (hang.includes(name)) return new Promise<T>(() => {});
    if (name in table) return table[name];
    throw dnsError(nxdomain ? "ENOTFOUND" : "ENODATA");
  };
  return {
    resolveMx: (name) => answer(name, mx),
    resolveTxt: async (name) => (await answer(name, txt)).map((record) => [record]),
    resolve4: (name) => answer(name, a),
  };
}

const HEALTHY: Answers = {
  mx: { "acme.com": [{ exchange: "aspmx.l.google.com", priority: 1 }] },
  txt: {
    "acme.com": ["v=spf1 include:_spf.google.com ~all", "google-site-verification=x"],
    "_spf.google.com": ["v=spf1 include:_netblocks.google.com ~all"],
    "_netblocks.google.com": ["v=spf1 ip4:35.190.247.0/24 ~all"],
    "_dmarc.acme.com": ["v=DMARC1; p=quarantine; rua=mailto:dmarc@acme.com"],
    "google._domainkey.acme.com": ["v=DKIM1; k=rsa; p=MIIBIjANBg"],
  },
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("runDeliverabilityCheck", () => {
  it("passes a well set up domain and leaves blocklists unchecked by default", async () => {
    const result = await runDeliverabilityCheck("acme.com", { dns: fakeDns(HEALTHY), now: new Date("2026-12-07T10:00:00Z") });
    expect(result.sections.map((section) => section.key)).toEqual(SECTION_ORDER);
    const byKey = Object.fromEntries(result.sections.map((section) => [section.key, section]));
    expect(byKey.spf.status).toBe("pass");
    expect(byKey.spf.details).toContain("DNS lookups: 2 of 10 allowed");
    expect(byKey.dmarc.status).toBe("pass");
    expect(byKey.dkim.status).toBe("pass");
    expect(byKey.dkim.summary).toContain('"google"');
    expect(byKey.mx.status).toBe("pass");
    expect(byKey.blocklists.status).toBe("not-checked");
    expect(byKey.blocklists.summary).toBe("Not checked here, run it on check.spamhaus.org.");
    expect(byKey.blocklists.link?.href).toBe("https://check.spamhaus.org/");
    expect(result.score).toBe(100);
    expect(result.domainFound).toBe(true);
    expect(result.checkedAt).toBe("2026-12-07T10:00:00.000Z");
    for (const section of result.sections) {
      if (section.status === "pass") expect(section.fix).toBeUndefined();
    }
  });

  it("fails a bare domain with a plain-English fix on every failing item", async () => {
    const result = await runDeliverabilityCheck("bare.com", { dns: fakeDns({}) });
    const byKey = Object.fromEntries(result.sections.map((section) => [section.key, section]));
    expect(byKey.spf.status).toBe("fail");
    expect(byKey.dmarc.status).toBe("fail");
    expect(byKey.dkim.status).toBe("partial");
    expect(byKey.dkim.summary).toBe("Not found on common selectors.");
    expect(byKey.mx.status).toBe("fail");
    for (const section of result.sections) {
      if (section.status !== "pass" && section.status !== "not-checked") expect(section.fix?.length).toBeGreaterThan(40);
    }
    expect(byKey.dmarc.fix).toContain("_dmarc.bare.com");
    // DKIM partial earns 10 of 85.
    expect(result.score).toBe(Math.round((10 / 85) * 100));
  });

  it("flags a domain that doesn't exist", async () => {
    const result = await runDeliverabilityCheck("nope-nope.com", { dns: fakeDns({}, true) });
    expect(result.domainFound).toBe(false);
    expect(result.score).toBe(0);
  });

  it("fails multiple SPF records, +all and too many lookups; partial for p=none without rua", async () => {
    const multiple = await runDeliverabilityCheck("acme.com", {
      dns: fakeDns({ txt: { "acme.com": ["v=spf1 ~all", "v=spf1 -all"], "_dmarc.acme.com": ["v=DMARC1; p=none"] } }),
    });
    expect(multiple.sections.find((s) => s.key === "spf")?.status).toBe("fail");
    const dmarc = multiple.sections.find((s) => s.key === "dmarc");
    expect(dmarc?.status).toBe("partial");
    expect(dmarc?.points).toBe(10);
    expect(dmarc?.fix).toContain("p=quarantine");
    expect(dmarc?.fix).not.toContain("rua=");
    expect(dmarc?.tip).toContain("rua=mailto:dmarc@acme.com");

    const plusAll = await runDeliverabilityCheck("acme.com", { dns: fakeDns({ txt: { "acme.com": ["v=spf1 +all"] } }) });
    expect(plusAll.sections.find((s) => s.key === "spf")?.status).toBe("fail");

    const includes = Array.from({ length: 11 }, (_, i) => `include:i${i}.com`).join(" ");
    const tooMany = await runDeliverabilityCheck("acme.com", {
      dns: fakeDns({ txt: { "acme.com": [`v=spf1 ${includes} ~all`] } }),
    });
    const spf = tooMany.sections.find((s) => s.key === "spf");
    expect(spf?.status).toBe("fail");
    expect(spf?.summary).toContain("The limit is 10");

    const softEnd = await runDeliverabilityCheck("acme.com", { dns: fakeDns({ txt: { "acme.com": ["v=spf1 mx ?all"] } }) });
    expect(softEnd.sections.find((s) => s.key === "spf")?.status).toBe("partial");
  });

  it("scores an outboundbd.com-style setup (p=quarantine, no rua) about 94, with the rua as a tip", async () => {
    const result = await runDeliverabilityCheck("acme.com", {
      dns: fakeDns({
        mx: { "acme.com": [{ exchange: "acme-com.mail.protection.outlook.com", priority: 0 }] },
        txt: {
          "acme.com": ["v=spf1 include:spf.protection.outlook.com -all"],
          "spf.protection.outlook.com": ["v=spf1 ip4:40.92.0.0/15 -all"],
          "_dmarc.acme.com": ["v=DMARC1; p=quarantine; pct=100; fo=1; adkim=r; aspf=r"],
          "selector1._domainkey.acme.com": ["v=DKIM1; k=rsa; p=MIIBIjANBg"],
        },
      }),
    });
    const dmarc = result.sections.find((s) => s.key === "dmarc");
    expect(dmarc).toMatchObject({ status: "pass", points: 20 });
    expect(dmarc?.fix).toBeUndefined();
    expect(dmarc?.tip).toContain("rua=mailto:dmarc@acme.com");
    expect(sectionStatusLabel(dmarc!)).toBe("Pass, with a tip");
    // 80 of 85 (blocklists not checked).
    expect(result.score).toBe(94);
  });

  it("scores p=none with a report address below p=quarantine without one", async () => {
    const result = await runDeliverabilityCheck("acme.com", {
      dns: fakeDns({
        ...HEALTHY,
        txt: { ...HEALTHY.txt, "_dmarc.acme.com": ["v=DMARC1; p=none; rua=mailto:dmarc@acme.com"] },
      }),
    });
    const dmarc = result.sections.find((s) => s.key === "dmarc");
    expect(dmarc).toMatchObject({ status: "partial", points: 15 });
    expect(dmarc?.tip).toBeUndefined();
    expect(sectionStatusLabel(dmarc!)).toBe("Needs work");
    // 75 of 85: DMARC record 10 + rua 5, no points for p=none.
    expect(result.score).toBe(88);
  });

  it("scores SPF part by part and warns from 8 lookups without taking points", async () => {
    const spfWith = async (record: string, extra: Record<string, string[]> = {}) => {
      const result = await runDeliverabilityCheck("acme.com", { dns: fakeDns({ txt: { "acme.com": [record], ...extra } }) });
      return result.sections.find((s) => s.key === "spf")!;
    };
    const includes = (n: number) => Array.from({ length: n }, (_, i) => `include:i${i}.com`).join(" ");

    const eight = await spfWith(`v=spf1 ${includes(8)} ~all`);
    expect(eight).toMatchObject({ status: "pass", points: 25 });
    expect(eight.tip).toContain("8 of the 10");
    expect(sectionStatusLabel(eight)).toBe("Pass, with a tip");

    const seven = await spfWith(`v=spf1 ${includes(7)} ~all`);
    expect(seven).toMatchObject({ status: "pass", points: 25 });
    expect(seven.tip).toBeUndefined();

    expect(await spfWith(`v=spf1 ${includes(11)} ~all`)).toMatchObject({ status: "fail", points: 15 });
    expect(await spfWith("v=spf1 mx ?all")).toMatchObject({ status: "partial", points: 20 });
    expect(await spfWith("v=spf1 mx")).toMatchObject({ status: "partial", points: 20 });
    expect(await spfWith("v=spf1 +all")).toMatchObject({ status: "fail", points: 20 });
    expect(
      await spfWith("v=spf1 redirect=_spf.acme.com", { "_spf.acme.com": ["v=spf1 ip4:192.0.2.0/24 -all"] }),
    ).toMatchObject({ status: "pass", points: 25 });
  });

  it("marks slow lookups as timed out and leaves them out of the score", async () => {
    const result = await runDeliverabilityCheck("acme.com", {
      dns: fakeDns({ ...HEALTHY, hang: ["acme.com"] }),
      perLookupMs: 30,
      totalMs: 200,
    });
    const byKey = Object.fromEntries(result.sections.map((section) => [section.key, section]));
    expect(byKey.spf.status).toBe("timed-out");
    expect(byKey.mx.status).toBe("timed-out");
    expect(byKey.spf.summary).toContain("Timed out");
    expect(byKey.dmarc.status).toBe("pass");
    expect(result.score).toBe(100);
  });

  it("stops at the total budget", async () => {
    const hangAll = Object.keys(HEALTHY.txt ?? {}).concat(["acme.com"]);
    const started = Date.now();
    const result = await runDeliverabilityCheck("acme.com", {
      dns: fakeDns({ hang: [...hangAll, ...Array.from({ length: 12 }, (_, i) => `x${i}`)] }),
      perLookupMs: 50,
      totalMs: 120,
    });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(result.score).toBe(Math.round((10 / 20) * 100));
  });

  it("checks blocklists only when a provider is switched on", async () => {
    vi.stubEnv("TOOLS_BLOCKLIST_SPAMHAUS_DBL", "true");
    const listed = await runDeliverabilityCheck("acme.com", {
      dns: fakeDns({ ...HEALTHY, a: { "acme.com.dbl.spamhaus.org": ["127.0.1.2"] } }),
    });
    const blocklists = listed.sections.find((s) => s.key === "blocklists");
    expect(blocklists?.status).toBe("fail");
    expect(blocklists?.summary).toContain("Spamhaus DBL");
    expect(blocklists?.fix).toBeTruthy();

    const clean = await runDeliverabilityCheck("acme.com", { dns: fakeDns(HEALTHY) });
    expect(clean.sections.find((s) => s.key === "blocklists")?.status).toBe("pass");

    const refused = await runDeliverabilityCheck("acme.com", {
      dns: fakeDns({ ...HEALTHY, a: { "acme.com.dbl.spamhaus.org": ["127.255.255.254"] } }),
    });
    expect(refused.sections.find((s) => s.key === "blocklists")?.status).toBe("not-checked");
  });

  it("every provider is off without its flag", () => {
    for (const provider of BLOCKLIST_PROVIDERS) expect(process.env[provider.flag]).not.toBe("true");
  });
});
