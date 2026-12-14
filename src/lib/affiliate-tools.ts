/**
 * The tools listed on /tools-i-use, in display order. To add a tool, add
 * one entry here: the page renders every entry, each with a "Visit [name]"
 * button. Every `url` is an affiliate link, so the page marks each one
 * rel="sponsored" (see `AFFILIATE_LINK_PROPS`) and opens it in a new tab.
 *
 * Copy rules for `description`: US spelling, no em or en dashes (see
 * tests/lib/agency-copy-no-dashes.test.ts, which scans this file).
 */

export type AffiliateTool = {
  /** Stable key, also the React key. */
  id: string;
  name: string;
  /** One line, first person. */
  description: string;
  /** The affiliate link. */
  url: string;
};

export const AFFILIATE_TOOLS: readonly AffiliateTool[] = [
  {
    id: "reachinbox",
    name: "ReachInbox",
    description: "My main sending platform for my own and client campaigns.",
    url: "https://www.reachinbox.ai/?via=abdullah",
  },
  {
    id: "instantly",
    name: "Instantly",
    description: "A solid cold email platform I use for client campaigns.",
    url: "https://instantly.ai/?via=aam",
  },
  {
    id: "zapmail",
    name: "Zapmail",
    description: "Fast setup for Google and Microsoft sending inboxes.",
    url: "https://zapmail.ai/?via=abdullah",
  },
  {
    id: "namecheap",
    name: "Namecheap",
    description: "Where I buy sending domains.",
    url: "https://www.kqzyfj.com/click-101919462-15083053?sid=outboundbd&url=https%3A%2F%2Fwww.namecheap.com%2Fdomains%2F",
  },
];

/** Spread onto every affiliate link: new tab, and marked as a paid link for search engines. */
export const AFFILIATE_LINK_PROPS = {
  target: "_blank",
  rel: "sponsored noopener noreferrer",
} as const;

export function visitToolLabel(tool: AffiliateTool): string {
  return `Visit ${tool.name}`;
}
