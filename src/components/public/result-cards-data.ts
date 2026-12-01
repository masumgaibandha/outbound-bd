import {
  campaignEvidence,
  type CampaignEvidenceItem,
} from "@/components/public/campaign-evidence-data";

// Designed result cards shared by the homepage Results bento and /results.
// No em or en dashes anywhere (see tests/lib/agency-copy-no-dashes.test.ts).
//
// Every number below is read from the evidence screenshot named in
// `evidenceId` (src/assets/results/, see campaign-evidence-data.ts). Never
// add a figure that can't be traced back to one of those screenshots, and
// never use a platform-reported open rate as a headline number.

export function evidenceById(id: string): CampaignEvidenceItem {
  const item = campaignEvidence.find((entry) => entry.id === id);
  if (!item) throw new Error(`Missing campaign evidence item: ${id}`);
  return item;
}

export type ResultStat = { value: string; label: string };

export const RESULT_CARDS = {
  inboxPlacement: {
    evidenceId: "inbox-placement-test-result2",
    tag: "Inbox placement test · Instantly",
    value: "98.29%",
    label: "landed in the inbox",
    detail: "3,907 of 3,975 received test emails",
    // Per-provider rows from inbox-placement-test-result2.png.
    rows: [
      { sender: "Google", recipient: "Google", inbox: "100%" },
      { sender: "Google", recipient: "Microsoft", inbox: "97.36%" },
      { sender: "Google", recipient: "Other", inbox: "100%" },
      { sender: "Microsoft", recipient: "Google", inbox: "100%" },
      { sender: "Microsoft", recipient: "Microsoft", inbox: "95.8%" },
      { sender: "Microsoft", recipient: "Other", inbox: "100%" },
    ],
  },
  warmup: {
    evidenceId: "campaign-result-smartlead",
    tag: "Sender warm-up · Smartlead",
    inbox: 42,
    total: 42,
    spam: 0,
  },
  campaignScale: {
    evidenceId: "instantly-campaign-result-2",
    tag: "Campaign at scale · Instantly",
    stats: [
      { value: "127,149", label: "sequences started" },
      { value: "140", label: "opportunities" },
    ] satisfies readonly ResultStat[],
  },
  campaignSteady: {
    evidenceId: "instantly-2025-08-05",
    tag: "Campaign performance · Instantly",
    stats: [
      { value: "5.6K", label: "sent" },
      { value: "2.7%", label: "reply rate" },
      { value: "25", label: "opportunities" },
    ] satisfies readonly ResultStat[],
  },
  // instantly-result_98.png: "Sequence started" 759, "Opportunities" 17.
  // The 98% on that screenshot is an open rate, so it is never shown here.
  smallerCampaign: {
    evidenceId: "instantly-result-98",
    tag: "Smaller campaign · Instantly",
    stats: [
      { value: "759", label: "prospects reached" },
      { value: "17", label: "opportunities" },
    ] satisfies readonly ResultStat[],
  },
} as const;

export const VIEW_SCREENSHOT_LABEL = "View original screenshot";

/**
 * Said wherever a screenshot with a redacted dollar figure is shown, so it
 * never looks like the platform itself left the figure out.
 */
export const DOLLAR_VALUES_NOTE = "Platform dollar values hidden because they are not verified revenue.";

/** The one footnote under every results grid, replacing per-card caveats. */
export const RESULTS_FOOTNOTE = `Real client results. Results vary by offer and market. ${DOLLAR_VALUES_NOTE}`;
