import type { MailboxOrderPrices, MailboxOrderTotals } from "@/lib/mailbox-order/pricing";
import type { MailboxOrderInput } from "@/lib/mailbox-order/schema";
import { formatPriceCents } from "@/lib/pricing-catalog";

/**
 * One labeled list of everything about an order, so the admin timeline
 * entry, the admin notification email and the customer's confirmation
 * all say the same thing. The prices used are part of it: they are the
 * database prices at the moment of the order, so a later price change in
 * `/admin/content/infrastructure` never rewrites what was quoted.
 */

export interface OrderRow {
  label: string;
  value: string;
}

/** "$2.50" or "$25", from integer cents. */
export const formatOrderCents = formatPriceCents;

export function domainsLine(order: Pick<MailboxOrderInput, "domainChoice" | "domainCount" | "ownDomains">): string {
  if (order.domainChoice === "buy") {
    return `${order.domainCount} ${order.domainCount === 1 ? "domain" : "domains"} bought by us`;
  }
  return `Your own: ${order.ownDomains.join(", ")}`;
}

/** The order itself: what they asked for and what it costs. */
export function orderRows(
  reference: string,
  order: MailboxOrderInput,
  totals: MailboxOrderTotals,
): OrderRow[] {
  const rows: OrderRow[] = [
    { label: "Reference", value: reference },
    { label: "Google Workspace inboxes", value: String(order.googleInboxes) },
    { label: "Microsoft 365 inboxes", value: String(order.microsoftInboxes) },
    { label: "Total inboxes", value: String(totals.totalInboxes) },
    { label: "Domains", value: domainsLine(order) },
  ];
  if (order.preferredDomainNames) rows.push({ label: "Preferred domain names", value: order.preferredDomainNames });
  if (order.senderNames) rows.push({ label: "Sender names", value: order.senderNames });
  if (order.notes) rows.push({ label: "Notes", value: order.notes });
  rows.push(...totalRows(totals));
  return rows;
}

/** Monthly, domains per year, setup fee and the first invoice. */
export function totalRows(totals: MailboxOrderTotals): OrderRow[] {
  return [
    { label: "Monthly total", value: `${formatOrderCents(totals.monthlyCents)} per month` },
    {
      label: "Domains per year",
      value: totals.boughtDomains > 0 ? `${formatOrderCents(totals.domainsPerYearCents)} per year` : "No charge (your own domains)",
    },
    { label: "Setup fee", value: `${formatOrderCents(totals.setupFeeCents)} one-time` },
    { label: "First invoice total", value: formatOrderCents(totals.firstInvoiceCents) },
  ];
}

/** The unit prices used, stored with the order. */
export function priceRows(prices: MailboxOrderPrices): OrderRow[] {
  return [
    { label: "Inbox price used", value: `${formatOrderCents(prices.inboxPriceCents)} per inbox per month` },
    { label: "Domain price used", value: `${formatOrderCents(prices.domainPricePerYearCents)} per domain per year` },
    { label: "Setup fee used", value: `${formatOrderCents(prices.setupFeeCents)} per order` },
  ];
}

/** The timeline entry's `details`: the order rows, the prices used and the exact cents. */
export function orderActivityDetails(
  reference: string,
  order: MailboxOrderInput,
  totals: MailboxOrderTotals,
  prices: MailboxOrderPrices,
): Record<string, string> {
  return {
    ...Object.fromEntries(
      [...orderRows(reference, order, totals), ...priceRows(prices)].map((row) => [row.label, row.value]),
    ),
    // Machine-readable copies, so nothing has to be parsed back out of "$25".
    monthlyCents: String(totals.monthlyCents),
    domainsPerYearCents: String(totals.domainsPerYearCents),
    setupFeeCents: String(totals.setupFeeCents),
    firstInvoiceCents: String(totals.firstInvoiceCents),
    inboxPriceCents: String(prices.inboxPriceCents),
    domainPricePerYearCents: String(prices.domainPricePerYearCents),
  };
}

/** Keys in the details that are for code, not for the timeline table. */
export const MACHINE_DETAIL_KEYS = [
  "monthlyCents",
  "domainsPerYearCents",
  "setupFeeCents",
  "firstInvoiceCents",
  "inboxPriceCents",
  "domainPricePerYearCents",
];
