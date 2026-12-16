import "server-only";

import type { Types } from "mongoose";

import { buildClientsFilterQuery, getCurrentMrrCents } from "@/lib/agency-admin/clients-repository";
import { CHANNEL_VALUES, CLOSED_STATUSES } from "@/lib/agency-admin/labels";
import {
  FREE_TOOL_LEAD_QUERY,
  followUpViewQuery,
  orderViewQuery,
} from "@/lib/agency-admin/lead-queues";
import {
  DHAKA_UTC_OFFSET_STRING,
  dhakaDateOnlyToUtcStart,
  lastNDhakaDayKeys,
} from "@/lib/agency-admin/timezone";
import { Client } from "@/lib/models/client";
import { Inquiry, type InquiryStatus, type LeadChannel } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";

/**
 * The figures behind the admin's Today page. Every number is a real query
 * over the stored records (never a sample), and each "needs you" count
 * uses the very query its linked list uses (`lead-queues.ts`,
 * `buildClientsFilterQuery`), so the two always agree. Days are
 * Asia/Dhaka.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** The trailing windows Today reports on. */
export const PULSE_DAYS = 7;
export const WIN_RATE_DAYS = 90;

/* ---------------------------------------------------------------------- */
/* Needs you today                                                        */
/* ---------------------------------------------------------------------- */

export interface NeedsYouToday {
  overdueFollowUps: number;
  uncontactedLeads: number;
  ordersAwaitingInvoice: number;
  paymentsDueThisWeek: { count: number; amountCents: number };
}

export async function getNeedsYouToday(now: Date = new Date()): Promise<NeedsYouToday> {
  await connectToDatabase();
  const billingQuery = buildClientsFilterQuery({ billing: "week" }, now);
  const [overdueFollowUps, uncontactedLeads, ordersAwaitingInvoice, dueRows] = await Promise.all([
    Inquiry.countDocuments(followUpViewQuery("overdue", now)),
    Inquiry.countDocuments(followUpViewQuery("uncontacted", now)),
    Inquiry.countDocuments(orderViewQuery("waiting")),
    Client.aggregate<{ count: number; amountCents: number }>([
      { $match: billingQuery },
      { $group: { _id: null, count: { $sum: 1 }, amountCents: { $sum: "$monthlyAmountCents" } } },
    ]),
  ]);
  return {
    overdueFollowUps,
    uncontactedLeads,
    ordersAwaitingInvoice,
    paymentsDueThisWeek: { count: dueRows[0]?.count ?? 0, amountCents: dueRows[0]?.amountCents ?? 0 },
  };
}


/* ---------------------------------------------------------------------- */
/* Pulse                                                                  */
/* ---------------------------------------------------------------------- */

export interface Pulse {
  mrrCents: number;
  /** New leads in the last 7 days, and in the 7 days before that. */
  newLeads: { current: number; previous: number };
  /** Leads moved to Call booked in the last 7 days (each lead once). */
  callsBooked: number;
  /** Leads closed in the last 90 days that are still closed: Won and Lost. */
  closed: { won: number; lost: number };
}

export async function getPulse(now: Date = new Date()): Promise<Pulse> {
  await connectToDatabase();
  const weekStart = new Date(now.getTime() - PULSE_DAYS * DAY_MS);
  const previousStart = new Date(now.getTime() - 2 * PULSE_DAYS * DAY_MS);
  const winStart = new Date(now.getTime() - WIN_RATE_DAYS * DAY_MS);

  const [mrrCents, current, previous, callRows, closeRows] = await Promise.all([
    getCurrentMrrCents(),
    Inquiry.countDocuments({ createdAt: { $gte: weekStart, $lte: now } }),
    Inquiry.countDocuments({ createdAt: { $gte: previousStart, $lt: weekStart } }),
    LeadActivity.distinct("leadId", { type: "status", toStatus: "CALL_BOOKED", createdAt: { $gte: weekStart, $lte: now } }),
    LeadActivity.distinct("leadId", {
      type: "status",
      toStatus: { $in: CLOSED_STATUSES },
      createdAt: { $gte: winStart, $lte: now },
    }) as Promise<Types.ObjectId[]>,
  ]);

  // A lead closed and then reopened isn't a win or a loss; its current stage decides.
  const stillClosed = closeRows.length
    ? await Inquiry.aggregate<{ _id: InquiryStatus; count: number }>([
        { $match: { _id: { $in: closeRows }, status: { $in: CLOSED_STATUSES } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ])
    : [];
  const closedCount = (status: InquiryStatus) => stillClosed.find((row) => row._id === status)?.count ?? 0;

  return {
    mrrCents,
    newLeads: { current, previous },
    callsBooked: callRows.length,
    closed: { won: closedCount("WON"), lost: closedCount("LOST") },
  };
}

/* ---------------------------------------------------------------------- */
/* Leads over the last 7 days                                             */
/* ---------------------------------------------------------------------- */

export interface RecentLeads {
  /** New leads per Asia/Dhaka day, oldest first, today last; quiet days are 0. */
  perDay: { day: string; count: number }[];
  /** The same leads by channel, largest first; channels with none are left out. */
  byChannel: { channel: LeadChannel; count: number }[];
}

export async function getRecentLeads(now: Date = new Date()): Promise<RecentLeads> {
  await connectToDatabase();
  const days = lastNDhakaDayKeys(PULSE_DAYS, now);
  const start = dhakaDateOnlyToUtcStart(days[0]);
  const match = { createdAt: { $gte: start, $lte: now } };

  const [dayRows, channelRows] = await Promise.all([
    Inquiry.aggregate<{ _id: string; count: number }>([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: DHAKA_UTC_OFFSET_STRING } },
          count: { $sum: 1 },
        },
      },
    ]),
    Inquiry.aggregate<{ _id: LeadChannel | null; count: number }>([
      { $match: match },
      { $group: { _id: "$channel", count: { $sum: 1 } } },
    ]),
  ]);

  const byDay = new Map(dayRows.map((row) => [row._id, row.count]));
  // Leads from before channels existed (none after migration 0003) count as Other.
  const byChannel = new Map<LeadChannel, number>();
  for (const row of channelRows) {
    const channel: LeadChannel = row._id && CHANNEL_VALUES.includes(row._id) ? row._id : "other";
    byChannel.set(channel, (byChannel.get(channel) ?? 0) + row.count);
  }

  return {
    perDay: days.map((day) => ({ day, count: byDay.get(day) ?? 0 })),
    byChannel: CHANNEL_VALUES.filter((channel) => (byChannel.get(channel) ?? 0) > 0)
      .map((channel) => ({ channel, count: byChannel.get(channel) ?? 0 }))
      .sort((a, b) => b.count - a.count),
  };
}

/* ---------------------------------------------------------------------- */
/* Free tools                                                             */
/* ---------------------------------------------------------------------- */

export interface FreeToolsWeek {
  /** PDF reports asked for in the last 7 Dhaka days (each one is a `tool-report` timeline entry). */
  reports: number;
  /** Leads from the tools that came in during those days. */
  leads: number;
}

export async function getFreeToolsWeek(now: Date = new Date()): Promise<FreeToolsWeek> {
  await connectToDatabase();
  const start = dhakaDateOnlyToUtcStart(lastNDhakaDayKeys(PULSE_DAYS, now)[0]);
  const window = { $gte: start, $lte: now };
  const [reports, leads] = await Promise.all([
    LeadActivity.countDocuments({ type: "tool-report", createdAt: window }),
    Inquiry.countDocuments({ $and: [FREE_TOOL_LEAD_QUERY, { createdAt: window }] }),
  ]);
  return { reports, leads };
}
