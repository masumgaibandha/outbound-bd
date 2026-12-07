/**
 * The shape of one Email Deliverability Checker result and its score.
 * Client-safe: the API returns this as JSON, the page renders it, and the
 * PDF report is built from the stored copy.
 */

export type CheckStatus = "pass" | "partial" | "fail" | "timed-out" | "not-checked";

export type SectionKey = "spf" | "dmarc" | "dkim" | "mx" | "blocklists";

export interface SectionLink {
  label: string;
  href: string;
}

export interface SectionResult {
  key: SectionKey;
  /** "SPF", "DMARC"... */
  name: string;
  status: CheckStatus;
  /** One short sentence: what we found. */
  summary: string;
  /** Supporting facts, e.g. the record itself or the selectors found. */
  details: string[];
  /** Plain-English fix, present whenever the status isn't "pass". */
  fix?: string;
  /** e.g. "run it on check.spamhaus.org". */
  link?: SectionLink;
}

export interface DeliverabilityResult {
  domain: string;
  /** ISO timestamp. */
  checkedAt: string;
  /** `null` when no section could be scored (everything timed out). */
  score: number | null;
  /** False when DNS says the domain doesn't exist at all. */
  domainFound: boolean;
  sections: SectionResult[];
}

/** Points per section. Sections that weren't checked or timed out are left out, and the score is scaled over the rest. */
export const SECTION_WEIGHTS: Record<SectionKey, number> = {
  spf: 25,
  dmarc: 25,
  dkim: 20,
  mx: 15,
  blocklists: 15,
};

/** Display order. */
export const SECTION_ORDER: SectionKey[] = ["spf", "dmarc", "dkim", "mx", "blocklists"];

/** Pass earns every point, partial half, fail none. */
const STATUS_SHARE: Partial<Record<CheckStatus, number>> = { pass: 1, partial: 0.5, fail: 0 };

export function scoreSections(sections: readonly SectionResult[]): number | null {
  let earned = 0;
  let possible = 0;
  for (const section of sections) {
    const share = STATUS_SHARE[section.status];
    if (share === undefined) continue;
    const weight = SECTION_WEIGHTS[section.key];
    earned += weight * share;
    possible += weight;
  }
  if (possible === 0) return null;
  return Math.round((earned / possible) * 100);
}

export const STATUS_LABELS: Record<CheckStatus, string> = {
  pass: "Pass",
  partial: "Needs work",
  fail: "Fail",
  "timed-out": "Timed out",
  "not-checked": "Not checked",
};

/** A one-word read of the score for the headline. */
export function scoreVerdict(score: number | null): string {
  if (score === null) return "Couldn't score";
  if (score >= 90) return "Excellent";
  if (score >= 70) return "Good, with fixes to make";
  if (score >= 40) return "At risk";
  return "Poor";
}
