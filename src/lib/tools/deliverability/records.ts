/**
 * Pure parsing for the DNS records the deliverability checker reads: SPF,
 * DMARC and DKIM TXT records. No network here; `check.ts` does the
 * lookups. Client-safe.
 */

/** `resolveTxt()` returns each record as chunks of at most 255 characters. */
export function joinTxtChunks(records: string[][]): string[] {
  return records.map((chunks) => chunks.join(""));
}

// ── SPF ────────────────────────────────────────────────────────────────

export const SPF_LOOKUP_LIMIT = 10;

export function findSpfRecords(txt: readonly string[]): string[] {
  return txt.filter((record) => /^v=spf1(\s|$)/i.test(record.trim()));
}

export type SpfAllQualifier = "+" | "-" | "~" | "?";

export interface ParsedSpf {
  /** Terms that cost one DNS lookup each: include, a, mx, ptr, exists, redirect. */
  lookupTerms: number;
  /** Domains to follow for their own lookups: include targets and the redirect target. */
  follow: string[];
  /** The qualifier on the "all" mechanism, if there is one. */
  allQualifier?: SpfAllQualifier;
  hasRedirect: boolean;
}

const LOOKUP_MECHANISMS = new Set(["include", "a", "mx", "ptr", "exists"]);

export function parseSpf(record: string): ParsedSpf {
  const terms = record.trim().split(/\s+/).slice(1);
  const parsed: ParsedSpf = { lookupTerms: 0, follow: [], hasRedirect: false };
  for (const rawTerm of terms) {
    const term = rawTerm.toLowerCase();
    if (term.startsWith("redirect=")) {
      parsed.lookupTerms += 1;
      parsed.hasRedirect = true;
      const target = term.slice("redirect=".length);
      if (target && !target.includes("%")) parsed.follow.push(target);
      continue;
    }
    if (term.includes("=")) continue; // other modifiers, e.g. exp=, cost no lookup here
    const qualifier = /^[+\-~?]/.test(term) ? (term[0] as SpfAllQualifier) : "+";
    const body = /^[+\-~?]/.test(term) ? term.slice(1) : term;
    const name = body.split(/[:/]/)[0];
    if (name === "all") {
      parsed.allQualifier = qualifier;
      continue;
    }
    if (LOOKUP_MECHANISMS.has(name)) {
      parsed.lookupTerms += 1;
      if (name === "include") {
        const target = body.slice("include:".length);
        if (target && !target.includes("%")) parsed.follow.push(target);
      }
    }
  }
  return parsed;
}

export type SpfFetch = (domain: string) => Promise<{ record?: string; timedOut?: boolean }>;

export interface SpfLookupCount {
  count: number;
  /** Some included records couldn't be read in time, so the real count may be higher. */
  incomplete: boolean;
}

/**
 * Total DNS lookups an SPF record costs (RFC 7208 allows 10), following
 * include and redirect targets. Stops early once over the limit, skips
 * loops, and never follows more than `maxFetches` records.
 */
export async function countSpfLookups(record: string, fetchSpf: SpfFetch, maxFetches = 20): Promise<SpfLookupCount> {
  let count = 0;
  let incomplete = false;
  let fetches = 0;
  const visited = new Set<string>();

  async function walk(spf: string): Promise<void> {
    const parsed = parseSpf(spf);
    count += parsed.lookupTerms;
    for (const target of parsed.follow) {
      if (count > SPF_LOOKUP_LIMIT) return;
      if (visited.has(target)) continue;
      visited.add(target);
      if (fetches >= maxFetches) {
        incomplete = true;
        return;
      }
      fetches += 1;
      const fetched = await fetchSpf(target);
      if (fetched.timedOut) {
        incomplete = true;
        continue;
      }
      if (fetched.record) await walk(fetched.record);
    }
  }

  await walk(record);
  return { count, incomplete };
}

// ── DMARC ──────────────────────────────────────────────────────────────

export function findDmarcRecords(txt: readonly string[]): string[] {
  return txt.filter((record) => /^v=dmarc1\s*(;|$)/i.test(record.trim()));
}

export interface ParsedDmarc {
  policy?: string;
  rua?: string;
}

export function parseDmarc(record: string): ParsedDmarc {
  const tags = new Map<string, string>();
  for (const part of record.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    tags.set(part.slice(0, index).trim().toLowerCase(), part.slice(index + 1).trim());
  }
  const rua = tags.get("rua");
  return { policy: tags.get("p")?.toLowerCase(), rua: rua ? rua : undefined };
}

// ── DKIM ───────────────────────────────────────────────────────────────

/** The selectors the checker probes, most common providers first. */
export const DKIM_SELECTORS = [
  "google",
  "selector1",
  "selector2",
  "k1",
  "s1",
  "s2",
  "default",
  "dkim",
  "mail",
  "zoho",
  "pm",
  "mandrill",
] as const;

/** A published key: a DKIM TXT record with a non-empty p= (an empty p= means the key was revoked). */
export function isDkimKeyRecord(record: string): boolean {
  const normalized = record.replace(/\s+/g, "");
  if (!/(^|;)p=/i.test(normalized)) return false;
  const match = normalized.match(/(?:^|;)p=([^;]*)/i);
  return Boolean(match && match[1].length > 0);
}
