import "server-only";

import { BLOCKLIST_PROVIDERS, SPAMHAUS_CHECK_URL, type BlocklistProvider } from "@/lib/tools/deliverability/blocklists";
import {
  createBudgetedLookup,
  createSystemDnsClient,
  type DnsClient,
  type Lookup,
  type LookupOutcome,
} from "@/lib/tools/deliverability/dns";
import {
  DKIM_SELECTORS,
  SPF_LOOKUP_LIMIT,
  countSpfLookups,
  findDmarcRecords,
  findSpfRecords,
  isDkimKeyRecord,
  joinTxtChunks,
  parseDmarc,
  parseSpf,
} from "@/lib/tools/deliverability/records";
import {
  SECTION_ORDER,
  scoreSections,
  type DeliverabilityResult,
  type SectionResult,
} from "@/lib/tools/deliverability/result";
import { isBlocklistProviderEnabled } from "@/lib/tools/env";

/**
 * Runs every check for one domain, by DNS only: MX, SPF (with its lookup
 * count), DMARC, DKIM on common selectors, and blocklists when a provider
 * is switched on. Each lookup gets 2 seconds and the whole check 8; a
 * section whose lookups ran out of time is "timed out" and left out of the
 * score. Every section that isn't a pass carries a plain-English fix,
 * written for a business owner rather than an engineer.
 *
 * Points are earned part by part (`POINTS`), so a small gap and a missing
 * record never score the same. Change any of them and bump
 * `SCORING_VERSION` in `result.ts`.
 */

const POINTS = {
  /** One valid record, 10 lookups or fewer, ends in -all or ~all. */
  spf: { record: 10, lookups: 10, all: 5 },
  /** A record, a quarantine/reject policy (p=none earns 0 here), a rua report address. */
  dmarc: { record: 10, policy: 10, rua: 5 },
  /** "Not found on common selectors" may just be a custom selector, so it keeps half. */
  dkim: { found: 20, notFound: 10 },
  mx: { found: 15 },
  blocklists: { clean: 15 },
} as const;

/** From this many SPF lookups on, a pass carries a "close to the limit" tip (no points lost). */
const SPF_LOOKUP_WARNING = 8;

export interface RunCheckOptions {
  dns?: DnsClient;
  perLookupMs?: number;
  totalMs?: number;
  now?: Date;
  /** Defaults to the providers switched on by their env flags. */
  blocklistProviders?: BlocklistProvider[];
}

export async function runDeliverabilityCheck(domain: string, options: RunCheckOptions = {}): Promise<DeliverabilityResult> {
  const dns = options.dns ?? createSystemDnsClient(options.perLookupMs);
  const lookup = createBudgetedLookup({ perLookupMs: options.perLookupMs, totalMs: options.totalMs });
  const providers =
    options.blocklistProviders ?? BLOCKLIST_PROVIDERS.filter((provider) => isBlocklistProviderEnabled(provider.flag));

  try {
    const [mx, txt, dmarc, dkim, blocklists] = await Promise.all([
      lookup(() => dns.resolveMx(domain)),
      lookup(() => dns.resolveTxt(domain)),
      lookup(() => dns.resolveTxt(`_dmarc.${domain}`)),
      Promise.all(
        DKIM_SELECTORS.map(async (selector) => ({
          selector,
          outcome: await lookup(() => dns.resolveTxt(`${selector}._domainkey.${domain}`)),
        })),
      ),
      checkBlocklists(domain, providers, dns, lookup),
    ]);

    const spf = await spfSection(domain, txt, dns, lookup);
    const sections: SectionResult[] = [spf, dmarcSection(domain, dmarc), dkimSection(dkim), mxSection(mx), blocklists];
    sections.sort((a, b) => SECTION_ORDER.indexOf(a.key) - SECTION_ORDER.indexOf(b.key));

    // A domain that doesn't exist can't send anything, whatever DKIM's "not found" would earn.
    const domainFound = !(mx.kind === "nxdomain" && txt.kind === "nxdomain");
    return {
      domain,
      checkedAt: (options.now ?? new Date()).toISOString(),
      score: domainFound ? scoreSections(sections) : 0,
      domainFound,
      sections,
    };
  } finally {
    dns.cancel?.();
  }
}

const TIMED_OUT_SUMMARY = "Timed out: your DNS didn't answer in time.";
const TIMED_OUT_FIX = "This is usually temporary. Run the check again in a minute.";
const LOOKUP_ERROR_SUMMARY = "We couldn't read this record: your DNS server returned an error.";

// ── MX ─────────────────────────────────────────────────────────────────

function mxSection(outcome: LookupOutcome<{ exchange: string; priority: number }[]>): SectionResult {
  const base = { key: "mx", name: "MX (mail server)" } as const;
  if (outcome.kind === "timeout") return { ...base, status: "timed-out", summary: TIMED_OUT_SUMMARY, details: [], fix: TIMED_OUT_FIX };
  const records = outcome.kind === "ok" ? outcome.value.filter((record) => record.exchange && record.exchange !== ".") : [];
  if (records.length > 0) {
    const sorted = [...records].sort((a, b) => a.priority - b.priority);
    return {
      ...base,
      status: "pass",
      points: POINTS.mx.found,
      summary: `Your domain can receive email (${sorted.length} mail server${sorted.length === 1 ? "" : "s"} found).`,
      details: sorted.slice(0, 5).map((record) => `${record.priority} ${record.exchange}`),
    };
  }
  return {
    ...base,
    status: "fail",
    points: 0,
    summary: outcome.kind === "error" ? LOOKUP_ERROR_SUMMARY : "No mail server (MX record) found.",
    details: [],
    fix: "Your domain has nowhere to receive email, so replies bounce and inbox providers treat mail from it as suspicious. Add the MX records your email provider gives you (Google Workspace and Microsoft 365 both list them in their setup guide) at your domain registrar or DNS host.",
  };
}

// ── SPF ────────────────────────────────────────────────────────────────

async function spfSection(domain: string, outcome: LookupOutcome<string[][]>, dns: DnsClient, lookup: Lookup): Promise<SectionResult> {
  const base = { key: "spf", name: "SPF" } as const;
  if (outcome.kind === "timeout") return { ...base, status: "timed-out", summary: TIMED_OUT_SUMMARY, details: [], fix: TIMED_OUT_FIX };
  if (outcome.kind === "error") {
    return { ...base, status: "fail", points: 0, summary: LOOKUP_ERROR_SUMMARY, details: [], fix: TIMED_OUT_FIX };
  }
  const records = outcome.kind === "ok" ? findSpfRecords(joinTxtChunks(outcome.value)) : [];

  if (records.length === 0) {
    return {
      ...base,
      status: "fail",
      points: 0,
      summary: "No SPF record found.",
      details: [],
      fix: `SPF is one line in your DNS that lists the services allowed to send email as ${domain}. Without it, Gmail and Outlook can't confirm your emails are really from you, so more of them land in spam. Add a TXT record on ${domain}. With Google Workspace it is: v=spf1 include:_spf.google.com ~all. With Microsoft 365: v=spf1 include:spf.protection.outlook.com ~all. Add an include for every other tool that sends email for you.`,
    };
  }
  if (records.length > 1) {
    return {
      ...base,
      status: "fail",
      // With more than one record SPF fails outright, so none of the parts count.
      points: 0,
      summary: `${records.length} SPF records found. Only one is allowed.`,
      details: records,
      fix: "Inbox providers reject SPF entirely when a domain has more than one SPF record, so right now none of your email passes SPF. Merge them into a single TXT record that starts with v=spf1, lists every include from each one, and ends with ~all.",
    };
  }

  const record = records[0];
  const parsed = parseSpf(record);
  const { count, incomplete } = await countSpfLookups(record, async (target) => {
    const result = await lookup(() => dns.resolveTxt(target));
    if (result.kind === "timeout") return { timedOut: true };
    if (result.kind !== "ok") return {};
    return { record: findSpfRecords(joinTxtChunks(result.value))[0] };
  });
  const details = [record, `DNS lookups: ${count} of ${SPF_LOOKUP_LIMIT} allowed${incomplete ? " (some includes timed out, so it may be more)" : ""}`];
  const withinLimit = count <= SPF_LOOKUP_LIMIT;
  // A redirect with no "all" of its own takes the target record's ending.
  const strictEnding =
    parsed.allQualifier === "-" || parsed.allQualifier === "~" || (parsed.allQualifier === undefined && parsed.hasRedirect);
  const points = POINTS.spf.record + (withinLimit ? POINTS.spf.lookups : 0) + (strictEnding ? POINTS.spf.all : 0);
  const tip =
    withinLimit && count >= SPF_LOOKUP_WARNING
      ? `Your SPF record uses ${count} of the ${SPF_LOOKUP_LIMIT} DNS lookups allowed. One or two more sending tools would push it over, and then SPF fails for all your email. Remove includes for tools you no longer use before adding new ones.`
      : undefined;

  if (!withinLimit) {
    return {
      ...base,
      status: "fail",
      points,
      summary: `Your SPF record needs ${count} DNS lookups. The limit is ${SPF_LOOKUP_LIMIT}.`,
      details,
      fix: "Every include in your SPF record makes the receiving server look up another record, and above 10 the whole check fails, so your email is treated as unauthenticated. Remove includes for tools you no longer send from, or ask your email provider about SPF flattening.",
    };
  }
  if (parsed.allQualifier === "+") {
    return {
      ...base,
      status: "fail",
      points,
      summary: 'Your SPF record ends with "+all", which allows anyone to send as you.',
      details,
      fix: 'Change the "+all" at the end of your SPF record to "~all". Right now any server in the world passes SPF for your domain, which makes spoofing easy and hurts your reputation.',
      ...(tip && { tip }),
    };
  }
  if (strictEnding) {
    return {
      ...base,
      status: "pass",
      points,
      summary: tip
        ? "One valid SPF record, within the lookup limit but close to it."
        : "One valid SPF record, within the lookup limit.",
      details,
      ...(tip && { tip }),
    };
  }
  return {
    ...base,
    status: "partial",
    points,
    ...(tip && { tip }),
    summary:
      parsed.allQualifier === "?"
        ? 'Your SPF record ends with "?all", which tells inboxes nothing.'
        : 'Your SPF record has no "all" at the end.',
    details,
    fix: 'End your SPF record with "~all" (or "-all" once you are sure every sending tool is listed). That tells inbox providers to distrust email from servers you haven\'t listed.',
  };
}

// ── DMARC ──────────────────────────────────────────────────────────────

function dmarcSection(domain: string, outcome: LookupOutcome<string[][]>): SectionResult {
  const base = { key: "dmarc", name: "DMARC" } as const;
  if (outcome.kind === "timeout") return { ...base, status: "timed-out", summary: TIMED_OUT_SUMMARY, details: [], fix: TIMED_OUT_FIX };
  if (outcome.kind === "error") {
    return { ...base, status: "fail", points: 0, summary: LOOKUP_ERROR_SUMMARY, details: [], fix: TIMED_OUT_FIX };
  }
  const records = outcome.kind === "ok" ? findDmarcRecords(joinTxtChunks(outcome.value)) : [];
  const starter = `v=DMARC1; p=quarantine; rua=mailto:dmarc@${domain}`;

  if (records.length === 0) {
    return {
      ...base,
      status: "fail",
      points: 0,
      summary: "No DMARC record found.",
      details: [],
      fix: `DMARC tells inbox providers what to do with email that fails SPF or DKIM, and sends you reports on who is sending as you. Gmail and Yahoo now expect it from anyone sending in volume. Add a TXT record named _dmarc.${domain} with: ${starter} (use an inbox you actually read for the reports).`,
    };
  }
  if (records.length > 1) {
    return {
      ...base,
      status: "fail",
      // Inbox providers ignore DMARC entirely here, so it counts as no record.
      points: 0,
      summary: `${records.length} DMARC records found. Only one is allowed.`,
      details: records,
      fix: `With more than one DMARC record, inbox providers ignore DMARC completely. Keep a single TXT record at _dmarc.${domain}.`,
    };
  }

  const record = records[0];
  const { policy, rua } = parseDmarc(record);
  const details = [record];
  const strong = policy === "quarantine" || policy === "reject";
  const points = POINTS.dmarc.record + (strong ? POINTS.dmarc.policy : 0) + (rua ? POINTS.dmarc.rua : 0);
  // A missing report address is a recommendation, never the reason a section "needs work".
  const ruaTip = rua
    ? {}
    : {
        tip: `Add rua=mailto:dmarc@${domain} (or any inbox you read) to your DMARC record so you get daily reports on who sends email as you.`,
      };

  if (policy !== "none" && !strong) {
    return {
      ...base,
      status: "fail",
      points,
      summary: "Your DMARC record has no valid policy (p=).",
      details,
      fix: `A DMARC record must say what to do with failing email: p=none, p=quarantine or p=reject. Replace it with: ${starter}`,
    };
  }
  if (strong) {
    return {
      ...base,
      status: "pass",
      points,
      summary: rua ? `DMARC is enforced (p=${policy}) and reports are on.` : `DMARC is enforced (p=${policy}).`,
      details,
      ...ruaTip,
    };
  }
  return {
    ...base,
    status: "partial",
    points,
    summary: 'DMARC is set up, but your policy is "none", which only monitors.',
    details,
    fix: "Once your reports show your own tools all pass, change p=none to p=quarantine so spoofed email goes to spam instead of the inbox.",
    ...ruaTip,
  };
}

// ── DKIM ───────────────────────────────────────────────────────────────

function dkimSection(probes: { selector: string; outcome: LookupOutcome<string[][]> }[]): SectionResult {
  const base = { key: "dkim", name: "DKIM" } as const;
  const found = probes.filter(
    (probe) => probe.outcome.kind === "ok" && joinTxtChunks(probe.outcome.value).some(isDkimKeyRecord),
  );
  if (found.length > 0) {
    return {
      ...base,
      status: "pass",
      points: POINTS.dkim.found,
      summary: `DKIM key found on selector${found.length === 1 ? "" : "s"} ${found.map((probe) => `"${probe.selector}"`).join(", ")}.`,
      details: found.map((probe) => `${probe.selector}._domainkey`),
    };
  }
  if (probes.every((probe) => probe.outcome.kind === "timeout")) {
    return { ...base, status: "timed-out", summary: TIMED_OUT_SUMMARY, details: [], fix: TIMED_OUT_FIX };
  }
  return {
    ...base,
    status: "partial",
    points: POINTS.dkim.notFound,
    summary: "Not found on common selectors.",
    details: [`Checked: ${DKIM_SELECTORS.join(", ")}`],
    fix: "DKIM adds a digital signature that proves your emails weren't changed on the way. We checked the 12 most common selector names and found no key. If your provider uses a custom selector this may be fine, but if you have never set DKIM up, turn it on in your email provider's admin panel (Google Workspace: Apps, Gmail, Authenticate email) and publish the TXT record it gives you.",
  };
}

// ── Blocklists ─────────────────────────────────────────────────────────

async function checkBlocklists(
  domain: string,
  providers: BlocklistProvider[],
  dns: DnsClient,
  lookup: Lookup,
): Promise<SectionResult> {
  const base = { key: "blocklists", name: "Blocklists" } as const;
  const link = { label: "check.spamhaus.org", href: SPAMHAUS_CHECK_URL };
  if (providers.length === 0) {
    return {
      ...base,
      status: "not-checked",
      summary: "Not checked here, run it on check.spamhaus.org.",
      details: [],
      link,
    };
  }

  const results = await Promise.all(
    providers.map(async (provider) => {
      const outcome = await lookup(() => dns.resolve4(`${domain}.${provider.zone}`));
      if (outcome.kind === "nxdomain" || outcome.kind === "none") return { provider, state: "clean" as const };
      if (outcome.kind === "ok") return { provider, state: provider.interpret(outcome.value) };
      return { provider, state: outcome.kind === "timeout" ? ("timeout" as const) : ("error" as const) };
    }),
  );

  const listed = results.filter((result) => result.state === "listed");
  const clean = results.filter((result) => result.state === "clean");
  const details = results.map(({ provider, state }) => `${provider.name}: ${BLOCKLIST_STATE_LABELS[state]}`);

  if (listed.length > 0) {
    return {
      ...base,
      status: "fail",
      points: 0,
      summary: `Your domain is listed on ${listed.map((result) => result.provider.name).join(" and ")}.`,
      details,
      link,
      fix: "Being on a domain blocklist sends much of your email to spam or gets it rejected. Find out why on the list's own lookup page, fix the cause (often a hacked form, a bought list or a sudden jump in volume), then request removal there.",
    };
  }
  if (clean.length > 0) {
    return { ...base, status: "pass", points: POINTS.blocklists.clean, summary: "Not listed on the blocklists we checked.", details };
  }
  if (results.some((result) => result.state === "timeout")) {
    return { ...base, status: "timed-out", summary: TIMED_OUT_SUMMARY, details, link, fix: TIMED_OUT_FIX };
  }
  return {
    ...base,
    status: "not-checked",
    summary: "The blocklists didn't answer. Run it on check.spamhaus.org.",
    details,
    link,
  };
}

const BLOCKLIST_STATE_LABELS = {
  clean: "not listed",
  listed: "listed",
  timeout: "timed out",
  error: "couldn't check",
} as const;
