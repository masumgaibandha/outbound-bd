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
  /**
   * A recommendation that costs no points, e.g. "add a DMARC report
   * address" or "your SPF record is close to the lookup limit". A pass
   * with a tip shows as "Pass, with a tip".
   */
  tip?: string;
  /**
   * Points earned, out of `SECTION_WEIGHTS[key]`. Set on every pass,
   * partial and fail; left out when the section timed out or wasn't
   * checked, since those don't count towards the score.
   */
  points?: number;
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

/**
 * Points per section. Sections that weren't checked or timed out are left
 * out, and the score is scaled over the rest. A section earns its points
 * part by part (see `check.ts`), so a small gap costs a few points and a
 * missing record costs them all.
 */
export const SECTION_WEIGHTS: Record<SectionKey, number> = {
  spf: 25,
  dmarc: 25,
  dkim: 20,
  mx: 15,
  blocklists: 15,
};

/** Display order. */
export const SECTION_ORDER: SectionKey[] = ["spf", "dmarc", "dkim", "mx", "blocklists"];

/**
 * Bump whenever the points a check earns change, so results stored under
 * older scoring are never served from the 10-minute cache.
 */
export const SCORING_VERSION = 2;

const SCORED_STATUSES: ReadonlySet<CheckStatus> = new Set(["pass", "partial", "fail"]);

/** Pass, partial and fail count towards the score; timed out and not checked don't. */
export function isScored(section: Pick<SectionResult, "status">): boolean {
  return SCORED_STATUSES.has(section.status);
}

export function scoreSections(sections: readonly SectionResult[]): number | null {
  let earned = 0;
  let possible = 0;
  for (const section of sections) {
    if (!isScored(section)) continue;
    const weight = SECTION_WEIGHTS[section.key];
    earned += Math.min(Math.max(section.points ?? 0, 0), weight);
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

/** The badge text for one section: "Pass, with a tip" when a pass carries a recommendation. */
export function sectionStatusLabel(section: Pick<SectionResult, "status" | "tip">): string {
  if (section.status === "pass" && section.tip) return "Pass, with a tip";
  return STATUS_LABELS[section.status];
}

/** How the score is worked out: the line under the score, on the page and in the PDF. */
export const SCORING_SUMMARY =
  "SPF 25, DMARC 25, DKIM 20, MX 15 and blocklists 15 points, scaled over the checks that ran. Each check earns its points part by part, so a small gap costs a few points and a missing record costs them all.";

/** A one-word read of the score for the headline. */
export function scoreVerdict(score: number | null): string {
  if (score === null) return "Couldn't score";
  if (score >= 90) return "Excellent";
  if (score >= 70) return "Good, with fixes to make";
  if (score >= 40) return "At risk";
  return "Poor";
}
