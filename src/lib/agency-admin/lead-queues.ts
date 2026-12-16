import "server-only";

import type { QueryFilter } from "mongoose";

import { buildLeadsFilterQuery } from "@/lib/agency-admin/leads-repository";
import { Inquiry, type InquiryDocument, type InquiryStatus } from "@/lib/models/inquiry";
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
