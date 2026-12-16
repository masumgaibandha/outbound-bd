import "server-only";

import { Types, type QueryFilter } from "mongoose";

import { buildLeadsFilterQuery, listLeadsWhere, type LeadListRow } from "@/lib/agency-admin/leads-repository";
import { Inquiry, type InquiryDocument, type InquiryStatus } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";

/**
 * The work queues the admin's Today page counts and links to, each one a
 * plain query over `Inquiry`, so the count on Today and the list it opens
 * can never disagree. All "today" maths is Asia/Dhaka (see
 * `buildLeadsFilterQuery`).
 */

const HOUR_MS = 60 * 60 * 1000;

/** A New lead nobody has contacted this long after it came in needs a first touch. */
export const UNCONTACTED_AFTER_MS = 24 * HOUR_MS;

/* ---------------------------------------------------------------------- */
/* Follow-ups                                                             */
/* ---------------------------------------------------------------------- */

export const FOLLOW_UP_VIEWS = ["due", "overdue", "week", "uncontacted"] as const;
export type FollowUpView = (typeof FOLLOW_UP_VIEWS)[number];

export function parseFollowUpView(raw: string | string[] | undefined): FollowUpView {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (FOLLOW_UP_VIEWS as readonly string[]).includes(value ?? "") ? (value as FollowUpView) : "due";
}

/**
 * - due: open leads with a follow-up today or earlier (overdue included);
 * - overdue: open leads whose follow-up day has passed;
 * - week: open leads due within the next 7 days, overdue included;
 * - uncontacted: still New more than 24 hours after they came in.
 */
export function followUpViewQuery(view: FollowUpView, now: Date = new Date()): QueryFilter<InquiryDocument> {
  if (view === "uncontacted") {
    return { status: "NEW", createdAt: { $lt: new Date(now.getTime() - UNCONTACTED_AFTER_MS) } };
  }
  const followUp = view === "due" ? "today" : view;
  return buildLeadsFilterQuery({ followUp }, now);
}

export const FOLLOW_UP_VIEW_SORT: Record<FollowUpView, Record<string, 1 | -1>> = {
  due: { nextFollowUpAt: 1 },
  overdue: { nextFollowUpAt: 1 },
  week: { nextFollowUpAt: 1 },
  uncontacted: { createdAt: 1 },
};

/* ---------------------------------------------------------------------- */
/* Inbox orders                                                           */
/* ---------------------------------------------------------------------- */

/**
 * Inbox orders are leads tagged `mailbox-order`; their stage is the order's
 * state (CLAUDE.md, "Inbox orders"): Proposal sent = invoiced, Won = paid.
 * Waiting for an invoice is any open stage before Proposal sent.
 */
export const ORDER_VIEWS = ["waiting", "invoiced", "paid", "all"] as const;
export type OrderView = (typeof ORDER_VIEWS)[number];

export const AWAITING_INVOICE_STATUSES: InquiryStatus[] = ["NEW", "CONTACTED", "REPLIED", "CALL_BOOKED"];

export function parseOrderView(raw: string | string[] | undefined): OrderView {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (ORDER_VIEWS as readonly string[]).includes(value ?? "") ? (value as OrderView) : "waiting";
}

export function orderViewQuery(view: OrderView): QueryFilter<InquiryDocument> {
  const query: QueryFilter<InquiryDocument> = { tags: "mailbox-order" };
  if (view === "waiting") query.status = { $in: AWAITING_INVOICE_STATUSES };
  if (view === "invoiced") query.status = "PROPOSAL_SENT";
  if (view === "paid") query.status = "WON";
  return query;
}

/* ---------------------------------------------------------------------- */
/* Free tools                                                             */
/* ---------------------------------------------------------------------- */

/**
 * A lead "from the free tools": created by a tool (source or channel
 * `free-tool`), from the checker's review popup, or an existing lead that
 * later asked a tool for a report (it then carries `tool`).
 */
export const FREE_TOOL_LEAD_QUERY: QueryFilter<InquiryDocument> = {
  $or: [
    { source: { $in: ["free-tool", "checker-popup"] } },
    { channel: "free-tool" },
    { tool: { $exists: true } },
  ],
};

/* ---------------------------------------------------------------------- */
/* Counts                                                                 */
/* ---------------------------------------------------------------------- */

export interface LeadQueueCounts {
  followUps: Record<FollowUpView, number>;
  orders: Record<OrderView, number>;
}

export async function getLeadQueueCounts(now: Date = new Date()): Promise<LeadQueueCounts> {
  await connectToDatabase();
  const [due, overdue, week, uncontacted, waiting, invoiced, paid, all] = await Promise.all([
    ...FOLLOW_UP_VIEWS.map((view) => Inquiry.countDocuments(followUpViewQuery(view, now))),
    ...ORDER_VIEWS.map((view) => Inquiry.countDocuments(orderViewQuery(view))),
  ]);
  return {
    followUps: { due, overdue, week, uncontacted },
    orders: { waiting, invoiced, paid, all },
  };
}

/* ---------------------------------------------------------------------- */
/* Inbox order rows                                                       */
/* ---------------------------------------------------------------------- */

/** One inbox order lead with its latest order, read from that order's `mailbox-order` timeline entry. */
export interface InboxOrderRow {
  lead: LeadListRow;
  /** "MO-XXXXXX"; absent only for a lead tagged by hand without an order entry. */
  reference?: string;
  googleInboxes?: number;
  microsoftInboxes?: number;
  totalInboxes?: number;
  firstInvoiceCents?: number;
  orderedAt?: Date;
  /** How many orders this lead has placed (an open lead collects later orders). */
  orderCount: number;
}

const MAX_SEARCH_REFERENCES = 50;

function toCount(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * The lead ids whose orders have a reference starting with `q` (case
 * ignored), when `q` looks like one ("MO-" and up to six reference
 * characters); `null` when it doesn't.
 */
export async function leadIdsForOrderReference(q: string): Promise<string[] | null> {
  const normalized = q.trim().toUpperCase();
  if (!/^MO-[0-9A-Z]{0,6}$/.test(normalized)) return null;
  await connectToDatabase();
  const rows = await LeadActivity.find({ type: "mailbox-order", "details.Reference": { $regex: `^${normalized}` } })
    .sort({ createdAt: -1 })
    .limit(MAX_SEARCH_REFERENCES)
    .select({ leadId: 1 })
    .lean<{ leadId: Types.ObjectId }[]>();
  return [...new Set(rows.map((row) => String(row.leadId)))];
}

/**
 * The query for one order view plus an optional search: a reference
 * ("MO-...") matches the order, anything else the lead's name, email,
 * company or domain.
 */
export async function inboxOrdersQuery(view: OrderView, q?: string): Promise<QueryFilter<InquiryDocument>> {
  const query = orderViewQuery(view);
  if (!q) return query;
  const ids = await leadIdsForOrderReference(q);
  if (ids) return { ...query, _id: { $in: ids } };
  return { ...query, ...buildLeadsFilterQuery({ q }) };
}

/** A page of inbox orders with each lead's latest order. `page`/`pageSize` must already be clamped. */
export async function listInboxOrdersPage(
  view: OrderView,
  q: string | undefined,
  page: number,
  pageSize: number,
): Promise<{ orders: InboxOrderRow[]; totalCount: number }> {
  const query = await inboxOrdersQuery(view, q);
  const { leads, totalCount } = await listLeadsWhere(query, { createdAt: view === "waiting" ? 1 : -1 }, page, pageSize);
  if (leads.length === 0) return { orders: [], totalCount };

  const latest = await LeadActivity.aggregate<{
    _id: Types.ObjectId;
    details?: Record<string, string>;
    createdAt: Date;
    orderCount: number;
  }>([
    { $match: { type: "mailbox-order", leadId: { $in: leads.map((lead) => new Types.ObjectId(lead.id)) } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: "$leadId", details: { $first: "$details" }, createdAt: { $first: "$createdAt" }, orderCount: { $sum: 1 } } },
  ]);
  const byLead = new Map(latest.map((row) => [String(row._id), row]));

  return {
    totalCount,
    orders: leads.map((lead) => {
      const order = byLead.get(lead.id);
      const details = order?.details ?? {};
      return {
        lead,
        reference: details.Reference,
        googleInboxes: toCount(details["Google Workspace inboxes"]),
        microsoftInboxes: toCount(details["Microsoft 365 inboxes"]),
        totalInboxes: toCount(details["Total inboxes"]),
        firstInvoiceCents: toCount(details.firstInvoiceCents),
        orderedAt: order?.createdAt,
        orderCount: order?.orderCount ?? 0,
      };
    }),
  };
}
