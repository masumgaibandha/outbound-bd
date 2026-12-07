// The free tools listed on /tools. No em or en dashes anywhere (see
// tests/lib/agency-copy-no-dashes.test.ts).

export type ToolStatus = "live" | "coming-soon";

export type ToolSlug =
  | "email-deliverability-checker"
  | "infrastructure-calculator"
  | "cold-email-copy-grader"
  | "roi-calculator";

export type ToolDefinition = {
  slug: ToolSlug;
  name: string;
  description: string;
  status: ToolStatus;
  /** Only live tools have a page. */
  href?: string;
};

export const TOOLS: ToolDefinition[] = [
  {
    slug: "email-deliverability-checker",
    name: "Email Deliverability Checker",
    description:
      "Check a domain's MX, SPF, DKIM and DMARC records in seconds, with a score out of 100 and a plain-English fix for anything that's wrong.",
    status: "live",
    href: "/tools/email-deliverability-checker",
  },
  {
    slug: "infrastructure-calculator",
    name: "Infrastructure Calculator",
    description: "Work out how many domains and inboxes you need to send your volume safely, and what it costs each month.",
    status: "coming-soon",
  },
  {
    slug: "cold-email-copy-grader",
    name: "Cold Email Copy Grader",
    description: "Paste a cold email and get a grade on length, clarity, personalization and spam-trigger words.",
    status: "coming-soon",
  },
  {
    slug: "roi-calculator",
    name: "ROI Calculator",
    description: "See what a cold email program could return from your deal size, close rate and meeting volume.",
    status: "coming-soon",
  },
];
