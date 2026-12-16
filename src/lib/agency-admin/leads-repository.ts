import "server-only";

import type { QueryFilter } from "mongoose";

import { leadDomain } from "@/lib/agency-admin/lead-domain";
import {
  LEAD_VIEW_VALUES,
  type LeadDetailsInput,
  type LeadFiltersInput,
  type LeadView,
  type NewLeadInput,
} from "@/lib/agency-admin/validation";
import { CLOSED_STATUSES } from "@/lib/agency-admin/labels";
import {
  dhakaDateOnlyToUtcEndExclusive,
  dhakaDateOnlyToUtcStart,
  utcInstantToDhakaDateOnly,
} from "@/lib/agency-admin/timezone";
import { recordLeadActivity } from "@/lib/agency-admin/lead-activity-repository";
import { Inquiry, type InquiryDocument, type InquiryStatus, type LeadChannel } from "@/lib/models/inquiry";
import { connectToDatabase } from "@/lib/mongoose";

/** A hard ceiling on the CSV export and dashboard aggregations — generous for a single small agency's lead volume, just enough to reject an absurd/unbounded query. */
const MAX_EXPORT_ROWS = 50_000;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Shared by the paginated list, the CSV export, and the dashboard
 * aggregation, so all three always agree on what "the current filters"
 * means. `filters` is assumed already zod-validated by the caller — this
 * function only ever reads plain strings out of it, never builds a query
 * from unvalidated input. `now` decides what "today" is for the
 * follow-up filter (Asia/Dhaka calendar days).
 */
export function buildLeadsFilterQuery(filters: LeadFiltersInput, now: Date = new Date()): QueryFilter<InquiryDocument> {
  const query: QueryFilter<InquiryDocument> = {};
  const and: QueryFilter<InquiryDocument>[] = [];

  if (filters.from || filters.to) {
    const createdAt: { $gte?: Date; $lt?: Date } = {};
    if (filters.from) createdAt.$gte = dhakaDateOnlyToUtcStart(filters.from);
    if (filters.to) createdAt.$lt = dhakaDateOnlyToUtcEndExclusive(filters.to);
    query.createdAt = createdAt;
  }

  if (filters.status) {
    query.status = filters.status as InquiryStatus;
  }

  if (filters.source) {
    query.source = filters.source as InquiryDocument["source"];
  }

  if (filters.channel) {
    query.channel = filters.channel as LeadChannel;
  }

  if (filters.tag) {
    query.tags = filters.tag;
  }

  if (filters.view && filters.view !== "all") {
    if (filters.view === "open") and.push({ status: { $nin: [...CLOSED_STATUSES] } });
    if (filters.view === "new") and.push({ status: "NEW" });
    if (filters.view === "won") and.push({ status: "WON" });
    if (filters.view === "lost") and.push({ status: "LOST" });
    if (filters.view === "due") {
      and.push({ status: { $nin: [...CLOSED_STATUSES] } });
      and.push({ nextFollowUpAt: { $lt: dhakaDayBounds(now).tomorrowStart } });
    }
  }

  if (filters.followUp) {
    const { todayStart, tomorrowStart } = dhakaDayBounds(now);
    and.push({ status: { $nin: [...CLOSED_STATUSES] } });
    if (filters.followUp === "overdue") and.push({ nextFollowUpAt: { $lt: todayStart } });
    if (filters.followUp === "today") and.push({ nextFollowUpAt: { $lt: tomorrowStart } });
    if (filters.followUp === "week") and.push({ nextFollowUpAt: { $lt: new Date(tomorrowStart.getTime() + 6 * DAY_MS) } });
    if (filters.followUp === "none") and.push({ nextFollowUpAt: { $exists: false } });
  }

  if (filters.q) {
    const pattern = new RegExp(escapeRegex(filters.q), "i");
    query.$or = [{ name: pattern }, { email: pattern }, { company: pattern }, { website: pattern }, { domain: pattern }];
  }

  if (and.length > 0) query.$and = and;
  return query;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The UTC instants where today and tomorrow start in Asia/Dhaka. */
export function dhakaDayBounds(now: Date = new Date()): { todayStart: Date; tomorrowStart: Date } {
  const today = utcInstantToDhakaDateOnly(now);
  return { todayStart: dhakaDateOnlyToUtcStart(today), tomorrowStart: dhakaDateOnlyToUtcEndExclusive(today) };
}

export interface LeadListRow {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  email: string;
  company?: string;
  website?: string;
  domain?: string;
  source: InquiryDocument["source"];
  channel: LeadChannel;
  service?: string;
  need?: string;
  budgetRange?: string;
  activeClients?: string;
  teamSize?: string;
  utmCampaign?: string;
  status: InquiryStatus;
  nextFollowUpAt?: Date;
}

export interface ListLeadsPageResult {
  leads: LeadListRow[];
  totalCount: number;
}

type LeanInquiry = InquiryDocument & { _id: unknown };

function toListRow(doc: LeanInquiry): LeadListRow {
  return {
    id: String(doc._id),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    name: doc.name,
    email: doc.email,
    company: doc.company,
    website: doc.website,
    domain: doc.domain,
    source: doc.source,
    channel: doc.channel ?? "website-form",
    service: doc.service,
    need: doc.need,
    budgetRange: doc.budgetRange,
    activeClients: doc.activeClients,
    teamSize: doc.teamSize,
    utmCampaign: doc.attribution?.utmCampaign,
    status: doc.status,
    nextFollowUpAt: doc.nextFollowUpAt,
  };
}

/** Far-future stand-in, so leads without a follow-up sort after every dated one. */
const NO_FOLLOW_UP_SORT_KEY = new Date("9999-12-31T00:00:00Z");

/** The ordered rows for a filter set; `sort` defaults to newest first. */
async function findSortedLeads(filters: LeadFiltersInput, skip: number, limit: number): Promise<LeanInquiry[]> {
  const query = buildLeadsFilterQuery(filters);
  if (filters.sort === "follow-up") {
    return Inquiry.aggregate<LeanInquiry>([
      { $match: query },
      { $addFields: { followUpSortKey: { $ifNull: ["$nextFollowUpAt", NO_FOLLOW_UP_SORT_KEY] } } },
      { $sort: { followUpSortKey: 1, createdAt: -1, _id: -1 } },
      { $skip: skip },
      { $limit: limit },
    ]);
  }
  const sort: Record<string, 1 | -1> =
    filters.sort === "updated" ? { updatedAt: -1, _id: -1 } : { createdAt: -1, _id: -1 };
  return Inquiry.find(query).sort(sort).skip(skip).limit(limit).lean<LeanInquiry[]>();
}

/** Offset-paginated. `page`/`pageSize` must already be clamped by the caller — trusted as plain numbers, never raw request input. */
export async function listLeadsPage(
  filters: LeadFiltersInput,
  page: number,
  pageSize: number,
): Promise<ListLeadsPageResult> {
  await connectToDatabase();
  const [rows, totalCount] = await Promise.all([
    findSortedLeads(filters, (page - 1) * pageSize, pageSize),
    Inquiry.countDocuments(buildLeadsFilterQuery(filters)),
  ]);
  return { leads: rows.map(toListRow), totalCount };
}

/**
 * A page of leads for a query the caller built (the Follow-ups, Inbox
 * orders and Free tools views, see `lead-queues.ts`). `page`/`pageSize`
 * must already be clamped.
 */
export async function listLeadsWhere(
  query: QueryFilter<InquiryDocument>,
  sort: Record<string, 1 | -1>,
  page: number,
  pageSize: number,
): Promise<ListLeadsPageResult> {
  await connectToDatabase();
  const [rows, totalCount] = await Promise.all([
    Inquiry.find(query)
      .sort({ ...sort, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean<LeanInquiry[]>(),
    Inquiry.countDocuments(query),
  ]);
  return { leads: rows.map(toListRow), totalCount };
}

/**
 * How many leads each saved view holds under the other filters, for the
 * tab counts on `/admin/leads`. `filters.view` is ignored: each view's own
 * count replaces it.
 */
export async function countLeadsByView(
  filters: LeadFiltersInput,
  now: Date = new Date(),
): Promise<Record<LeadView, number>> {
  await connectToDatabase();
  const counts = await Promise.all(
    LEAD_VIEW_VALUES.map((view) => Inquiry.countDocuments(buildLeadsFilterQuery({ ...filters, view }, now))),
  );
  return Object.fromEntries(LEAD_VIEW_VALUES.map((view, index) => [view, counts[index]])) as Record<LeadView, number>;
}

/** The leads with these ids, newest first, for a CSV of a selection. `ids` must already be validated (`leadIdListSchema`). */
export async function listLeadsByIds(ids: string[]): Promise<LeadListRow[]> {
  await connectToDatabase();
  const rows = await Inquiry.find({ _id: { $in: ids } })
    .sort({ createdAt: -1, _id: -1 })
    .lean<LeanInquiry[]>();
  return rows.map(toListRow);
}

/**
 * Moves every lead in `ids` to `status`, one `changeLeadStatus` each, so
 * each lead gets its own timeline entry (and none for a lead already in
 * that stage). Returns how many leads exist and were processed. `ids` must
 * already be validated.
 */
export async function bulkChangeLeadStatus(ids: string[], status: InquiryStatus, actor: string): Promise<number> {
  let changed = 0;
  for (const id of ids) {
    if (await changeLeadStatus(id, status, actor)) changed += 1;
  }
  return changed;
}

/** Every filtered row, capped at `MAX_EXPORT_ROWS` — used only by the CSV export, never the paginated list. */
export async function listAllFilteredLeads(filters: LeadFiltersInput): Promise<LeadListRow[]> {
  await connectToDatabase();
  const rows = await findSortedLeads(filters, 0, MAX_EXPORT_ROWS);
  return rows.map(toListRow);
}

export type LeadDetail = InquiryDocument & { id: string };

/**
 * `.lean()` reads skip Mongoose's schema defaults (same caveat
 * `models/inquiry.ts` documents for `source` on a legacy document) — a
 * document created before `statusHistory`/`notes` existed has neither field
 * at all. Defaulted to `[]` here, once, so every caller (the detail page,
 * the two mutations below) can treat both arrays as always present.
 */
function toLeadDetail(doc: InquiryDocument & { _id: unknown }): LeadDetail {
  return {
    ...doc,
    id: String(doc._id),
    statusHistory: doc.statusHistory ?? [],
    notes: doc.notes ?? [],
  };
}

/** `null` if no document matches `id` — the caller renders a not-found state, never throws. */
export async function findLeadById(id: string): Promise<LeadDetail | null> {
  await connectToDatabase();
  const doc = await Inquiry.findById(id).lean<(InquiryDocument & { _id: unknown }) | null>();
  if (!doc) return null;
  return toLeadDetail(doc);
}

/**
 * Sets `status` and records a "status" activity with the stage it moved
 * from (read atomically, from the same update). `null` if `id` doesn't
 * match any document. Re-saving the stage a lead is already in changes
 * nothing and records nothing — a board drop back into the same column
 * isn't an event.
 */
export async function changeLeadStatus(id: string, status: InquiryStatus, actor: string): Promise<LeadDetail | null> {
  await connectToDatabase();
  const before = await Inquiry.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: "before" }).lean<
    (InquiryDocument & { _id: unknown }) | null
  >();
  if (!before) return null;
  if (before.status !== status) {
    await recordLeadActivity({ leadId: id, type: "status", actor, fromStatus: before.status, toStatus: status });
  }
  return toLeadDetail({ ...before, status });
}

/** Records a "note" activity and marks the lead as just updated. Append-only. `null` if `id` doesn't match any document. */
export async function addLeadNote(id: string, text: string, actor: string): Promise<LeadDetail | null> {
  await connectToDatabase();
  const doc = await Inquiry.findByIdAndUpdate(id, { $set: { updatedAt: new Date() } }, { returnDocument: "after", timestamps: false }).lean<
    (InquiryDocument & { _id: unknown }) | null
  >();
  if (!doc) return null;
  await recordLeadActivity({ leadId: id, type: "note", actor, text });
  return toLeadDetail(doc);
}

/** How many leads sit in each stage right now, across all time (not the dashboard's date range). Stages with no leads are absent. */
export async function getPipelineStageCounts(): Promise<Partial<Record<InquiryStatus, number>>> {
  await connectToDatabase();
  const rows = await Inquiry.aggregate<{ _id: InquiryStatus; count: number }>([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

export interface DashboardStats {
  totalLeads: number;
  bySource: { source: string; count: number }[];
  byStatus: { status: string; count: number }[];
  byUtmCampaign: { campaign: string; count: number }[];
  byUtmContent: { content: string; count: number }[];
  toCallBookedOrBeyond: number;
  toWon: number;
}

const PAST_CALL_BOOKED: InquiryStatus[] = ["CALL_BOOKED", "PROPOSAL_SENT", "WON", "LOST"];

/**
 * All figures scoped to `filters`' date range (source/status/q filters, if
 * present, apply too — the dashboard and the leads list share one filter
 * shape). Conversion rate is "reached CALL_BOOKED or a later stage in the
 * pipeline, ever" and "reached WON" — both computed against the leads
 * CREATED in the selected range, not against status changes that happened
 * in the range, so the denominator is stable regardless of when a lead's
 * status was last touched.
 */
export async function getDashboardStats(filters: LeadFiltersInput): Promise<DashboardStats> {
  await connectToDatabase();
  const query = buildLeadsFilterQuery(filters);

  const [totalLeads, bySourceAgg, byStatusAgg, byCampaignAgg, byContentAgg, pastCallBookedCount, wonCount] =
    await Promise.all([
      Inquiry.countDocuments(query),
      Inquiry.aggregate<{ _id: string; count: number }>([
        { $match: query },
        { $group: { _id: "$source", count: { $sum: 1 } } },
      ]),
      Inquiry.aggregate<{ _id: string; count: number }>([
        { $match: query },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Inquiry.aggregate<{ _id: string; count: number }>([
        { $match: { ...query, "attribution.utmCampaign": { $exists: true, $ne: "" } } },
        { $group: { _id: "$attribution.utmCampaign", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 20 },
      ]),
      Inquiry.aggregate<{ _id: string; count: number }>([
        { $match: { ...query, "attribution.utmContent": { $exists: true, $ne: "" } } },
        { $group: { _id: "$attribution.utmContent", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 20 },
      ]),
      Inquiry.countDocuments({ ...query, status: { $in: PAST_CALL_BOOKED } }),
      Inquiry.countDocuments({ ...query, status: "WON" }),
    ]);

  return {
    totalLeads,
    bySource: bySourceAgg.map((row) => ({ source: row._id, count: row.count })),
    byStatus: byStatusAgg.map((row) => ({ status: row._id, count: row.count })),
    byUtmCampaign: byCampaignAgg.map((row) => ({ campaign: row._id, count: row.count })),
    byUtmContent: byContentAgg.map((row) => ({ content: row._id, count: row.count })),
    toCallBookedOrBeyond: pastCallBookedCount,
    toWon: wonCount,
  };
}

/* ---------------------------------------------------------------------- */
/* CRM (Phase 1): board, follow-ups, adding and editing leads.            */
/* ---------------------------------------------------------------------- */

export interface BoardLead {
  id: string;
  name: string;
  company?: string;
  domain?: string;
  channel: LeadChannel;
  status: InquiryStatus;
  nextFollowUpAt?: string;
}

/** Won and Lost leads stay on the board this long after their last change, then live only in the table. */
const CLOSED_ON_BOARD_DAYS = 30;
const MAX_BOARD_LEADS = 600;

/**
 * Every open lead plus recently closed ones, most recently touched first,
 * optionally narrowed by search and channel. Dates are ISO strings: this
 * crosses into the client-side board.
 */
export async function listBoardLeads(
  filters: Pick<LeadFiltersInput, "q" | "channel">,
  now: Date = new Date(),
): Promise<BoardLead[]> {
  await connectToDatabase();
  const query = buildLeadsFilterQuery({ q: filters.q, channel: filters.channel }, now);
  const closedSince = new Date(now.getTime() - CLOSED_ON_BOARD_DAYS * DAY_MS);
  query.$and = [
    ...(query.$and ?? []),
    { $or: [{ status: { $nin: [...CLOSED_STATUSES] } }, { updatedAt: { $gte: closedSince } }] },
  ];
  const rows = await Inquiry.find(query)
    .sort({ updatedAt: -1, _id: -1 })
    .limit(MAX_BOARD_LEADS)
    .select({ name: 1, company: 1, domain: 1, channel: 1, status: 1, nextFollowUpAt: 1 })
    .lean<LeanInquiry[]>();
  return rows.map((doc) => ({
    id: String(doc._id),
    name: doc.name,
    company: doc.company,
    domain: doc.domain,
    channel: doc.channel ?? "website-form",
    status: doc.status,
    nextFollowUpAt: doc.nextFollowUpAt?.toISOString(),
  }));
}

/** Open leads whose follow-up is due today or earlier (Asia/Dhaka), oldest due first. */
export async function listDueFollowUps(limit = 12, now: Date = new Date()): Promise<{ leads: LeadListRow[]; totalCount: number }> {
  await connectToDatabase();
  const query = buildLeadsFilterQuery({ followUp: "today" }, now);
  const [rows, totalCount] = await Promise.all([
    Inquiry.find(query).sort({ nextFollowUpAt: 1, _id: 1 }).limit(limit).lean<LeanInquiry[]>(),
    Inquiry.countDocuments(query),
  ]);
  return { leads: rows.map(toListRow), totalCount };
}

/** The most recently updated lead with this email (any stage), or `null`. */
export async function findLeadIdByEmail(email: string, excludeId?: string): Promise<string | null> {
  await connectToDatabase();
  const filter: QueryFilter<InquiryDocument> = { email: email.toLowerCase() };
  if (excludeId) filter._id = { $ne: excludeId };
  const doc = await Inquiry.findOne(filter).sort({ updatedAt: -1 }).select({ _id: 1 }).lean<{ _id: unknown } | null>();
  return doc ? String(doc._id) : null;
}

export type CreateLeadResult = { ok: true; id: string } | { ok: false; duplicateId: string };

/**
 * A lead added by hand from `/admin/leads/new`. Refuses an email that is
 * already a lead (any stage) and returns that lead's id instead, so staff
 * open it rather than splitting one person's history in two.
 */
export async function createManualLead(input: NewLeadInput, actor: string): Promise<CreateLeadResult> {
  await connectToDatabase();
  const duplicateId = await findLeadIdByEmail(input.email);
  if (duplicateId) return { ok: false, duplicateId };

  const created = await Inquiry.create({
    source: "manual",
    channel: input.channel,
    name: input.name,
    email: input.email,
    company: input.company,
    website: input.website,
    domain: leadDomain(input.website, input.email),
    status: input.status,
    nextFollowUpAt: input.nextFollowUp ? dhakaDateOnlyToUtcStart(input.nextFollowUp) : undefined,
  });
  const id = String(created._id);

  if (input.status !== "NEW") {
    await recordLeadActivity({ leadId: id, type: "status", actor, fromStatus: "NEW", toStatus: input.status as InquiryStatus });
  }
  if (input.note) {
    await recordLeadActivity({ leadId: id, type: "note", actor, text: input.note });
  }
  return { ok: true, id };
}

export type UpdateLeadResult = { ok: true; changedFields: string[] } | { ok: false; reason: "not-found" } | { ok: false; reason: "duplicate"; duplicateId: string };

/** Saves edited contact details and records which fields changed. Recomputes `domain`. */
export async function updateLeadDetails(id: string, input: LeadDetailsInput, actor: string): Promise<UpdateLeadResult> {
  await connectToDatabase();
  const current = await Inquiry.findById(id).lean<LeanInquiry | null>();
  if (!current) return { ok: false, reason: "not-found" };

  if (input.email !== current.email) {
    const duplicateId = await findLeadIdByEmail(input.email, id);
    if (duplicateId) return { ok: false, reason: "duplicate", duplicateId };
  }

  const next = { name: input.name, email: input.email, company: input.company, website: input.website, channel: input.channel };
  const changedFields = (Object.keys(next) as (keyof typeof next)[]).filter(
    (field) => (next[field] ?? "") !== ((current[field] as string | undefined) ?? ""),
  );
  if (changedFields.length === 0) return { ok: true, changedFields };

  const set: Record<string, unknown> = { name: next.name, email: next.email, channel: next.channel };
  const unset: Record<string, ""> = {};
  for (const field of ["company", "website"] as const) {
    if (next[field]) set[field] = next[field];
    else unset[field] = "";
  }
  const domain = leadDomain(next.website, next.email);
  if (domain) set.domain = domain;
  else unset.domain = "";

  await Inquiry.updateOne({ _id: id }, { $set: set, ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}) });
  await recordLeadActivity({ leadId: id, type: "updated", actor, changedFields });
  return { ok: true, changedFields };
}

/** Sets (a `YYYY-MM-DD` Dhaka date) or clears (`null`) the next follow-up. `false` if the lead doesn't exist. Records nothing when unchanged. */
export async function setLeadFollowUp(id: string, dateOnly: string | null, actor: string): Promise<boolean> {
  await connectToDatabase();
  const followUpAt = dateOnly ? dhakaDateOnlyToUtcStart(dateOnly) : undefined;
  const before = await Inquiry.findByIdAndUpdate(
    id,
    followUpAt ? { $set: { nextFollowUpAt: followUpAt } } : { $unset: { nextFollowUpAt: "" } },
    { returnDocument: "before" },
  ).lean<LeanInquiry | null>();
  if (!before) return false;
  if ((before.nextFollowUpAt?.getTime() ?? null) !== (followUpAt?.getTime() ?? null)) {
    await recordLeadActivity({ leadId: id, type: "follow-up", actor, followUpAt });
  }
  return true;
}
