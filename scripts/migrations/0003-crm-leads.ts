/**
 * CRM (Phase 1) backfill for the `inquiries` collection. Three idempotent
 * steps:
 *
 * 1. `channel: "website-form"` on every lead missing it. Every lead before
 *    the CRM came from a website form. The schema default covers Mongoose
 *    reads but not raw filters or `.lean()` reads — same reason 0002 exists.
 * 2. `domain` (see `src/lib/agency-admin/lead-domain.ts`) on every lead
 *    missing it whose website or email yields one. A lead with neither (a
 *    free mailbox and no website) stays without, and is simply re-checked
 *    on a re-run.
 * 3. Copies each lead's legacy `statusHistory` and `notes` arrays into the
 *    `leadactivities` collection, which the CRM timeline reads. Each copy
 *    gets a `migrationKey` (`<leadId>:status:<i>` / `<leadId>:note:<i>`)
 *    under a unique index and is written as an upsert on that key, so a
 *    re-run copies only entries added since (old production code keeps
 *    appending to those arrays until the CRM code is deployed — run this
 *    once more right before that deploy). The arrays themselves are left
 *    untouched.
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/migrations/0003-crm-leads.ts
 *     -> DRY RUN (default). Read-only; reports counts only, never a name,
 *        email or note.
 *   npx tsx --env-file=.env.local scripts/migrations/0003-crm-leads.ts --apply
 *     -> Performs the writes.
 *
 * WARNING — READ BEFORE RUNNING:
 * `.env.local` holds the Production MONGODB_URI. Running this against
 * Production requires the owner's explicit authorization, and a JSON
 * backup of `inquiries` (and `clients`) first:
 *   npx tsx --env-file=.env.local scripts/backup-collections.ts inquiries clients
 */
import { fileURLToPath } from "node:url";
import type { AnyBulkWriteOperation, Db, Document, ObjectId } from "mongodb";

import { leadDomain } from "../../src/lib/agency-admin/lead-domain";

// Mongoose's default collection names — see 0002's doc comment for why the
// server-only models aren't imported here.
const INQUIRIES_COLLECTION = "inquiries";
const LEAD_ACTIVITIES_COLLECTION = "leadactivities";
const MIGRATION_ACTOR = "migration";
const BATCH_SIZE = 500;

export interface CrmLeadsMigrationOptions {
  apply: boolean;
}

export interface CrmLeadsMigrationSummary {
  apply: boolean;
  channelMissing: number;
  channelSet?: number;
  domainMissing: number;
  domainSet?: number;
  activitiesToCopy: number;
  activitiesCopied?: number;
}

interface LegacyLead {
  _id: ObjectId;
  website?: string;
  email?: string;
  statusHistory?: { status: string; changedAt: Date }[];
  notes?: { text: string; createdAt: Date }[];
}

/** The `leadactivities` documents a lead's legacy arrays become, each with its stable `migrationKey`. */
export function legacyActivitiesFor(lead: LegacyLead): Document[] {
  const id = String(lead._id);
  const entries: Document[] = [];
  (lead.statusHistory ?? []).forEach((entry, index, history) => {
    entries.push({
      leadId: lead._id,
      type: "status",
      actor: MIGRATION_ACTOR,
      // Every lead starts NEW, so the first change is from NEW; later ones from the entry before.
      fromStatus: index === 0 ? "NEW" : history[index - 1].status,
      toStatus: entry.status,
      createdAt: entry.changedAt,
      migrationKey: `${id}:status:${index}`,
    });
  });
  (lead.notes ?? []).forEach((note, index) => {
    entries.push({
      leadId: lead._id,
      type: "note",
      actor: MIGRATION_ACTOR,
      text: note.text,
      createdAt: note.createdAt,
      migrationKey: `${id}:note:${index}`,
    });
  });
  return entries;
}

export async function runCrmLeadsMigration(
  db: Db,
  options: CrmLeadsMigrationOptions,
  log: { info: (msg: string) => void; warn: (msg: string) => void } = {
    info: (msg) => console.log(msg),
    warn: (msg) => console.warn(msg),
  },
): Promise<CrmLeadsMigrationSummary> {
  const { apply } = options;
  const inquiries = db.collection(INQUIRIES_COLLECTION);
  const activities = db.collection(LEAD_ACTIVITIES_COLLECTION);

  log.info(`=== 0003-crm-leads: ${apply ? "APPLY (writes enabled)" : "DRY RUN (read-only)"} ===`);
  if (apply) {
    log.warn("WARNING: --apply performs real writes. Back up inquiries and clients first.");
  }

  // Step 1: channel.
  const channelFilter = { channel: { $exists: false } };
  const channelMissing = await inquiries.countDocuments(channelFilter);
  log.info(`Step 1: ${channelMissing} lead(s) missing "channel".`);
  let channelSet: number | undefined;
  if (apply && channelMissing > 0) {
    const result = await inquiries.updateMany(channelFilter, { $set: { channel: "website-form" } });
    channelSet = result.modifiedCount;
    log.info(`Step 1: set "channel" on ${channelSet} lead(s).`);
  }

  // Step 2: domain.
  const domainMissing = await inquiries.countDocuments({ domain: { $exists: false } });
  log.info(`Step 2: ${domainMissing} lead(s) missing "domain".`);
  let domainSet = 0;
  if (apply && domainMissing > 0) {
    const cursor = inquiries.find<LegacyLead>(
      { domain: { $exists: false } },
      { projection: { _id: 1, website: 1, email: 1 } },
    );
    let batch: AnyBulkWriteOperation[] = [];
    for await (const lead of cursor) {
      const domain = leadDomain(lead.website, lead.email);
      if (!domain) continue;
      batch.push({ updateOne: { filter: { _id: lead._id, domain: { $exists: false } }, update: { $set: { domain } } } });
      if (batch.length >= BATCH_SIZE) {
        domainSet += (await inquiries.bulkWrite(batch, { ordered: false })).modifiedCount;
        batch = [];
      }
    }
    if (batch.length > 0) domainSet += (await inquiries.bulkWrite(batch, { ordered: false })).modifiedCount;
    log.info(`Step 2: set "domain" on ${domainSet} lead(s).`);
  }

  // Step 3: activity history.
  if (apply) {
    // Same definition as the Mongoose model's index, so the app's own
    // index sync later finds it already in place.
    await activities.createIndex(
      { migrationKey: 1 },
      { unique: true, name: "uniq_migration_key", partialFilterExpression: { migrationKey: { $exists: true } } },
    );
  }

  const leadCursor = inquiries.find<LegacyLead>(
    { $or: [{ "statusHistory.0": { $exists: true } }, { "notes.0": { $exists: true } }] },
    { projection: { _id: 1, statusHistory: 1, notes: 1 } },
  );
  let activitiesToCopy = 0;
  let activitiesCopied = 0;
  let pending: Document[] = [];

  async function flush() {
    if (pending.length === 0) return;
    const keys = pending.map((entry) => entry.migrationKey as string);
    const existing = new Set(
      (await activities.find({ migrationKey: { $in: keys } }, { projection: { migrationKey: 1 } }).toArray()).map(
        (doc) => doc.migrationKey as string,
      ),
    );
    const missing = pending.filter((entry) => !existing.has(entry.migrationKey as string));
    activitiesToCopy += missing.length;
    if (apply && missing.length > 0) {
      const result = await activities.bulkWrite(
        missing.map((entry) => ({
          updateOne: { filter: { migrationKey: entry.migrationKey }, update: { $setOnInsert: entry }, upsert: true },
        })),
        { ordered: false },
      );
      activitiesCopied += result.upsertedCount;
    }
    pending = [];
  }

  for await (const lead of leadCursor) {
    pending.push(...legacyActivitiesFor(lead));
    if (pending.length >= BATCH_SIZE) await flush();
  }
  await flush();
  log.info(`Step 3: ${activitiesToCopy} legacy history entr${activitiesToCopy === 1 ? "y" : "ies"} not yet copied.`);
  if (apply) log.info(`Step 3: copied ${activitiesCopied} entr${activitiesCopied === 1 ? "y" : "ies"}.`);

  const summary: CrmLeadsMigrationSummary = apply
    ? { apply, channelMissing, channelSet: channelSet ?? 0, domainMissing, domainSet, activitiesToCopy, activitiesCopied }
    : { apply, channelMissing, domainMissing, activitiesToCopy };
  log.info("=== Summary ===");
  log.info(JSON.stringify(summary, null, 2));
  return summary;
}

async function main(): Promise<void> {
  const { MongoClient } = await import("mongodb");
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI not set");

  const client = new MongoClient(uri);
  await client.connect();
  try {
    await runCrmLeadsMigration(client.db(), { apply: process.argv.includes("--apply") });
  } finally {
    await client.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error("MIGRATION_ERROR", error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
