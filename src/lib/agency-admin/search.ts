import "server-only";

import type { Types } from "mongoose";

import { STATUS_LABELS } from "@/lib/agency-admin/labels";
import { leadIdsForOrderReference } from "@/lib/agency-admin/lead-queues";
import { CLIENT_STATUS_LABELS } from "@/lib/agency-admin/clients-labels";
import { BlogPost } from "@/lib/models/blog-post";
import { Client } from "@/lib/models/client";
import { Inquiry, type InquiryStatus } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { connectToDatabase } from "@/lib/mongoose";

/**
 * The admin's global search (the Ctrl+K / Cmd+K palette): leads, clients,
 * inbox orders by MO- reference, and blog posts, a few of each. Server
 * only, reached through `/admin/search`, which checks the sign-in session
 * first. It returns only what the palette shows: a title, one line of
 * context and the admin page to open, never whole documents.
 */

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;
/** Results per group. */
export const SEARCH_GROUP_LIMIT = 5;

export type SearchGroupKey = "leads" | "clients" | "orders" | "posts";

export interface SearchResult {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
}

export interface SearchGroup {
  key: SearchGroupKey;
  label: string;
  results: SearchResult[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Trimmed, length-checked search text, or `null` when there is nothing worth searching for. */
export function normalizeSearchQuery(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim().replace(/\s+/g, " ");
  if (value.length < SEARCH_MIN_LENGTH || value.length > SEARCH_MAX_LENGTH) return null;
  return value;
}

type IdDoc = { _id: Types.ObjectId };

async function searchLeads(pattern: RegExp): Promise<SearchResult[]> {
  const rows = await Inquiry.find({
    $or: [{ name: pattern }, { email: pattern }, { company: pattern }, { domain: pattern }],
  })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(SEARCH_GROUP_LIMIT)
    .select({ name: 1, email: 1, company: 1, status: 1 })
    .lean<(IdDoc & { name: string; email: string; company?: string; status: InquiryStatus })[]>();
  return rows.map((row) => ({
    id: String(row._id),
    title: row.name,
    subtitle: [row.company, row.email, STATUS_LABELS[row.status]].filter(Boolean).join(" · "),
    href: `/admin/leads/${row._id}`,
  }));
}

async function searchClients(pattern: RegExp): Promise<SearchResult[]> {
  const rows = await Client.find({ $or: [{ company: pattern }, { name: pattern }, { email: pattern }] })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(SEARCH_GROUP_LIMIT)
    .select({ company: 1, name: 1, status: 1 })
    .lean<(IdDoc & { company: string; name: string; status: keyof typeof CLIENT_STATUS_LABELS })[]>();
  return rows.map((row) => ({
    id: String(row._id),
    title: row.company,
    subtitle: [row.name, CLIENT_STATUS_LABELS[row.status]].filter(Boolean).join(" · "),
    href: `/admin/clients/${row._id}`,
  }));
}

async function searchOrders(q: string): Promise<SearchResult[]> {
  const leadIds = await leadIdsForOrderReference(q);
  if (!leadIds || leadIds.length === 0) return [];
  const prefix = q.trim().toUpperCase();
  const [orders, leads] = await Promise.all([
    LeadActivity.find({ type: "mailbox-order", "details.Reference": { $regex: `^${escapeRegex(prefix)}` } })
      .sort({ createdAt: -1 })
      .limit(SEARCH_GROUP_LIMIT)
      .select({ leadId: 1, details: 1 })
      .lean<{ _id: Types.ObjectId; leadId: Types.ObjectId; details?: Record<string, string> }[]>(),
    Inquiry.find({ _id: { $in: leadIds } })
      .select({ name: 1, company: 1 })
      .lean<(IdDoc & { name: string; company?: string })[]>(),
  ]);
  const leadById = new Map(leads.map((lead) => [String(lead._id), lead]));
  return orders.map((order) => {
    const lead = leadById.get(String(order.leadId));
    const inboxes = order.details?.["Total inboxes"];
    return {
      id: String(order._id),
      title: order.details?.Reference ?? "Inbox order",
      subtitle: [lead?.company ?? lead?.name, inboxes ? `${inboxes} inboxes` : undefined].filter(Boolean).join(" · "),
      href: `/admin/leads/${order.leadId}`,
    };
  });
}

async function searchPosts(pattern: RegExp): Promise<SearchResult[]> {
  const rows = await BlogPost.find({ $or: [{ title: pattern }, { slug: pattern }] })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(SEARCH_GROUP_LIMIT)
    .select({ title: 1, slug: 1, status: 1 })
    .lean<(IdDoc & { title: string; slug: string; status: string })[]>();
  return rows.map((row) => ({
    id: String(row._id),
    title: row.title,
    subtitle: `${row.status === "PUBLISHED" ? "Published" : "Draft"} · /blog/${row.slug}`,
    href: `/admin/blog/${row._id}`,
  }));
}

/** Every group with at least one result, in palette order. `q` must come from `normalizeSearchQuery`. */
export async function searchAdmin(q: string): Promise<SearchGroup[]> {
  await connectToDatabase();
  const pattern = new RegExp(escapeRegex(q), "i");
  const [leads, clients, orders, posts] = await Promise.all([
    searchLeads(pattern),
    searchClients(pattern),
    searchOrders(q),
    searchPosts(pattern),
  ]);
  const groups: SearchGroup[] = [
    { key: "leads", label: "Leads", results: leads },
    { key: "clients", label: "Clients", results: clients },
    { key: "orders", label: "Inbox orders", results: orders },
    { key: "posts", label: "Blog posts", results: posts },
  ];
  return groups.filter((group) => group.results.length > 0);
}
