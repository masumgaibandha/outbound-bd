import "server-only";

import { Types } from "mongoose";

import {
  MAX_COMPANY_LENGTH,
  MAX_NAME_LENGTH,
  leadEmailSchema,
  optionalWebsiteSchema,
} from "@/lib/agency-admin/validation";
import {
  domainFromEmail,
  domainFromWebsite,
  isFreeMailboxDomain,
} from "@/lib/agency-admin/lead-domain";
import {
  IMPORT_PREVIEW_ROWS,
  IMPORT_WRITE_CHUNK,
  emptyImportCounts,
  stageFromText,
  type ImportCounts,
  type ImportPreview,
  type ImportPreviewRow,
  type ImportRequest,
  type ImportRow,
} from "@/lib/agency-admin/lead-import";
import { Client } from "@/lib/models/client";
import { Inquiry, type InquiryStatus } from "@/lib/models/inquiry";
import { LeadActivity } from "@/lib/models/lead-activity";
import { LeadImportBatch } from "@/lib/models/lead-import-batch";

/**
 * The CSV lead import's server side. `previewLeadImport` is the dry run:
 * it classifies every row and writes nothing. `commitLeadImport` runs the
 * same classification again (never trusting the browser's preview) and
 * writes the result as one batch; `undoLeadImport` removes what a batch
 * added, except leads someone has worked on since. Every row is matched
 * against existing leads by email, and optionally by company domain.
 */

const MAX_NOTE_LENGTH = 2000;

interface PreparedRow {
  row: number;
  email: string;
  name: string;
  company?: string;
  website?: string;
  domain?: string;
  status: InquiryStatus;
  note?: string;
  warnings: string[];
  invalidReason?: string;
}

const clean = (value: string | undefined) => {
  const trimmed = value?.replace(/\s+/g, " ").trim();
  return trimmed ? trimmed : undefined;
};

function prepareRow(raw: ImportRow, index: number): PreparedRow {
  const row = index + 1;
  const warnings: string[] = [];
  const emailResult = leadEmailSchema.safeParse(raw.email ?? "");
  const email = emailResult.success
    ? emailResult.data
    : (raw.email ?? "").trim().toLowerCase();

  const company = clean(raw.company)?.slice(0, MAX_COMPANY_LENGTH);
  const fullName =
    clean(raw.name) ??
    clean([raw.firstName, raw.lastName].filter(Boolean).join(" "));
  const name = (fullName ?? company ?? email.split("@")[0] ?? "").slice(
    0,
    MAX_NAME_LENGTH,
  );

  let website: string | undefined;
  const rawWebsite = clean(raw.website);
  if (rawWebsite) {
    const websiteResult = optionalWebsiteSchema.safeParse(rawWebsite);
    if (websiteResult.success) website = websiteResult.data;
    else warnings.push("Website wasn't a usable address, so it was left out");
  }

  let status: InquiryStatus = "NEW";
  const rawStage = clean(raw.stage);
  if (rawStage) {
    const stage = stageFromText(rawStage);
    if (stage) status = stage;
    else
      warnings.push(
        `Stage “${rawStage.slice(0, 40)}” isn't one we use, so it imports as New`,
      );
  }

  const emailDomain = domainFromEmail(email);
  const domain =
    domainFromWebsite(website) ??
    (emailDomain && !isFreeMailboxDomain(emailDomain)
      ? emailDomain
      : undefined);
  const note = clean(raw.note)?.slice(0, MAX_NOTE_LENGTH);

  return {
    row,
    email,
    name,
    company,
    website,
    domain,
    status,
    note,
    warnings,
    invalidReason: !raw.email?.trim()
      ? "No email"
      : !emailResult.success
        ? "Email isn't valid"
        : undefined,
  };
}

interface ExistingLead {
  _id: Types.ObjectId;
  email: string;
  domain?: string;
  company?: string;
  website?: string;
  status: InquiryStatus;
  createdAt: Date;
}

type Classified = PreparedRow & {
  outcome: ImportPreviewRow["outcome"];
  reason?: string;
  existing?: ExistingLead;
  fill?: Record<string, string>;
};

async function classify(request: ImportRequest): Promise<Classified[]> {
  const prepared = request.rows.map(prepareRow);
  const emails = [
    ...new Set(
      prepared.filter((row) => !row.invalidReason).map((row) => row.email),
    ),
  ];
  const domains = [
    ...new Set(
      prepared
        .map((row) => row.domain)
        .filter((domain): domain is string => Boolean(domain)),
    ),
  ];

  const [byEmailDocs, byDomainDocs] = await Promise.all([
    Inquiry.find(
      { email: { $in: emails } },
      { email: 1, domain: 1, company: 1, website: 1, status: 1, createdAt: 1 },
    ).lean<ExistingLead[]>(),
    request.skipDomainDuplicates && domains.length > 0
      ? Inquiry.find(
          { domain: { $in: domains } },
          { email: 1, domain: 1, status: 1, createdAt: 1 },
        ).lean<ExistingLead[]>()
      : Promise.resolve([] as ExistingLead[]),
  ]);

  // One email may have more than one lead (an old Won/Lost one and a newer one): match the newest.
  const byEmail = new Map<string, ExistingLead>();
  for (const lead of byEmailDocs) {
    const current = byEmail.get(lead.email);
    if (!current || lead.createdAt > current.createdAt)
      byEmail.set(lead.email, lead);
  }
  const byDomain = new Map<string, ExistingLead>();
  for (const lead of byDomainDocs)
    if (lead.domain && !byDomain.has(lead.domain))
      byDomain.set(lead.domain, lead);

  const seen = new Set<string>();
  return prepared.map((row): Classified => {
    if (row.invalidReason)
      return { ...row, outcome: "invalid", reason: row.invalidReason };
    if (seen.has(row.email)) return { ...row, outcome: "duplicate-in-file" };
    seen.add(row.email);

    const existing = byEmail.get(row.email);
    if (existing) {
      if (request.onEmailDuplicate === "skip")
        return { ...row, outcome: "duplicate-email", existing };
      const fill: Record<string, string> = {};
      if (row.company && !existing.company) fill.company = row.company;
      if (row.website && !existing.website) fill.website = row.website;
      if (row.domain && !existing.domain) fill.domain = row.domain;
      if (Object.keys(fill).length === 0 && !row.note) {
        return {
          ...row,
          outcome: "duplicate-email",
          existing,
          reason: "The lead already has these details",
        };
      }
      return { ...row, outcome: "fill-empty", existing, fill };
    }

    const sameCompany = row.domain ? byDomain.get(row.domain) : undefined;
    if (sameCompany) {
      return {
        ...row,
        outcome: "duplicate-domain",
        existing: sameCompany,
        reason: `${row.domain} is already a lead`,
      };
    }
    return { ...row, outcome: "new" };
  });
}

function countOutcomes(rows: Classified[]): ImportCounts {
  const counts = emptyImportCounts();
  for (const row of rows) counts[row.outcome] += 1;
  return counts;
}

function toPreviewRow(row: Classified): ImportPreviewRow {
  const reasons = [row.reason, ...row.warnings].filter(Boolean);
  return {
    row: row.row,
    email: row.email,
    name: row.name,
    outcome: row.outcome,
    reason: reasons.length > 0 ? reasons.join(". ") : undefined,
    existingLeadId: row.existing ? String(row.existing._id) : undefined,
  };
}

/** The dry run: what importing this file would do, row by row. Writes nothing. */
export async function previewLeadImport(
  request: ImportRequest,
): Promise<ImportPreview> {
  const rows = await classify(request);
  // Rows that need a look first (skipped, adjusted), then the rest, capped.
  const interesting = (row: Classified) =>
    row.outcome !== "new" || row.warnings.length > 0;
  const ordered = [
    ...rows.filter(interesting),
    ...rows.filter((row) => !interesting(row)),
  ];
  return {
    counts: countOutcomes(rows),
    rows: ordered.slice(0, IMPORT_PREVIEW_ROWS).map(toPreviewRow),
    totalRows: rows.length,
  };
}

export interface CommitResult {
  batchId: string;
  counts: ImportCounts;
  createdCount: number;
  filledCount: number;
}

export async function commitLeadImport(
  request: ImportRequest,
  actor: string,
  now = new Date(),
): Promise<CommitResult> {
  const rows = await classify(request);
  const counts = countOutcomes(rows);

  const batch = await LeadImportBatch.create({
    fileName: request.fileName,
    channel: request.channel,
    actor,
    counts,
    createdAt: now,
  });
  const batchId = String(batch._id);

  // New leads, in chunks.
  const newRows = rows.filter((row) => row.outcome === "new");
  let createdCount = 0;
  for (let start = 0; start < newRows.length; start += IMPORT_WRITE_CHUNK) {
    const chunk = newRows.slice(start, start + IMPORT_WRITE_CHUNK);
    const docs = chunk.map((row) => ({
      _id: new Types.ObjectId(),
      source: "import",
      channel: request.channel,
      name: row.name,
      email: row.email,
      company: row.company,
      website: row.website,
      domain: row.domain,
      status: row.status,
      importBatchId: batchId,
      createdAt: now,
      updatedAt: now,
    }));
    await Inquiry.insertMany(docs, { ordered: true });
    createdCount += docs.length;

    const notes = chunk.flatMap((row, i) =>
      row.note
        ? [
            {
              leadId: docs[i]._id,
              type: "note",
              actor,
              text: row.note,
              importBatchId: batchId,
              createdAt: now,
            },
          ]
        : [],
    );
    if (notes.length > 0)
      await LeadActivity.insertMany(notes, { ordered: true });
  }

  // Existing leads: fill empty fields, add the row's note.
  const fillRows = rows.filter(
    (row) => row.outcome === "fill-empty" && row.existing,
  );
  const filled: { leadId: Types.ObjectId; values: Record<string, string> }[] =
    [];
  for (let start = 0; start < fillRows.length; start += IMPORT_WRITE_CHUNK) {
    const chunk = fillRows.slice(start, start + IMPORT_WRITE_CHUNK);
    const updates = chunk.filter(
      (row) => row.fill && Object.keys(row.fill).length > 0,
    );
    if (updates.length > 0) {
      // Each field is set only if it is still empty, in case someone filled it since the dry run.
      await Inquiry.bulkWrite(
        updates.flatMap((row) =>
          Object.entries(row.fill ?? {}).map(([field, value]) => ({
            updateOne: {
              filter: {
                _id: row.existing!._id,
                $or: [
                  { [field]: { $exists: false } },
                  { [field]: "" },
                  { [field]: null },
                ],
              },
              update: { $set: { [field]: value, updatedAt: now } },
              timestamps: false,
            },
          })),
        ),
        { ordered: false },
      );
      for (const row of updates)
        filled.push({ leadId: row.existing!._id, values: row.fill ?? {} });
    }

    const activities = chunk.flatMap((row) => {
      const entries: Record<string, unknown>[] = [];
      const fields = Object.keys(row.fill ?? {}).filter(
        (field) => field !== "domain",
      );
      if (fields.length > 0) {
        entries.push({
          leadId: row.existing!._id,
          type: "updated",
          actor,
          changedFields: fields,
          details: { import: request.fileName },
          importBatchId: batchId,
          createdAt: now,
        });
      }
      if (row.note) {
        entries.push({
          leadId: row.existing!._id,
          type: "note",
          actor,
          text: row.note,
          importBatchId: batchId,
          createdAt: now,
        });
      }
      return entries;
    });
    if (activities.length > 0)
      await LeadActivity.insertMany(activities, { ordered: true });
  }

  await LeadImportBatch.updateOne(
    { _id: batch._id },
    { $set: { createdCount, filledCount: fillRows.length, filled } },
  );

  return { batchId, counts, createdCount, filledCount: fillRows.length };
}

export type UndoResult =
  | { ok: true; removed: number; kept: number; cleared: number }
  | { ok: false; reason: "not-found" | "already-undone" };

/**
 * Removes the leads a batch created, with their history, and clears the
 * fields it filled on existing leads. A lead someone has worked on since
 * (any activity the import didn't write, or a client made from it) is kept,
 * and so is a filled field that has changed since.
 */
export async function undoLeadImport(
  batchId: string,
  actor: string,
  now = new Date(),
): Promise<UndoResult> {
  if (!Types.ObjectId.isValid(batchId))
    return { ok: false, reason: "not-found" };
  const batch = await LeadImportBatch.findById(batchId).lean();
  if (!batch) return { ok: false, reason: "not-found" };
  if (batch.undoneAt) return { ok: false, reason: "already-undone" };

  // Claim the undo first, so two clicks can't both run it.
  const claimed = await LeadImportBatch.updateOne(
    { _id: batch._id, undoneAt: { $exists: false } },
    { $set: { undoneAt: now, undoneBy: actor } },
  );
  if (claimed.modifiedCount === 0)
    return { ok: false, reason: "already-undone" };

  const createdIds = (
    await Inquiry.find({ importBatchId: batchId }, { _id: 1 }).lean()
  ).map((lead) => lead._id);
  const [workedOn, converted] = await Promise.all([
    LeadActivity.distinct("leadId", {
      leadId: { $in: createdIds },
      importBatchId: { $ne: batchId },
    }),
    Client.distinct("sourceInquiryId", {
      sourceInquiryId: { $in: createdIds },
    }),
  ]);
  const keep = new Set([...workedOn, ...converted].map(String));
  const removeIds = createdIds.filter((id) => !keep.has(String(id)));

  if (removeIds.length > 0) {
    await LeadActivity.deleteMany({ leadId: { $in: removeIds } });
    await Inquiry.deleteMany({
      _id: { $in: removeIds },
      importBatchId: batchId,
    });
  }

  // Clear filled fields that still hold the imported value.
  let cleared = 0;
  for (const entry of batch.filled ?? []) {
    for (const [field, value] of Object.entries(entry.values ?? {})) {
      const result = await Inquiry.updateOne(
        { _id: entry.leadId, [field]: value },
        { $unset: { [field]: "" } },
        { timestamps: false },
      );
      cleared += result.modifiedCount;
    }
  }
  // The import's own notes and edit entries on leads that stay as they were before it.
  const keptCreated = createdIds.filter((id) => keep.has(String(id)));
  await LeadActivity.deleteMany({
    importBatchId: batchId,
    leadId: { $nin: keptCreated },
  });

  await LeadImportBatch.updateOne(
    { _id: batch._id },
    {
      $set: {
        undoRemovedCount: removeIds.length,
        undoKeptCount: keptCreated.length,
      },
    },
  );
  return {
    ok: true,
    removed: removeIds.length,
    kept: keptCreated.length,
    cleared,
  };
}

export interface ImportBatchView {
  id: string;
  fileName: string;
  channel: string;
  actor: string;
  createdAt: string;
  createdCount: number;
  filledCount: number;
  skippedCount: number;
  undoneAt?: string;
  undoneBy?: string;
  undoRemovedCount?: number;
  undoKeptCount?: number;
}

export async function listImportBatches(
  limit = 10,
): Promise<ImportBatchView[]> {
  const batches = await LeadImportBatch.find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return batches.map((batch) => {
    const counts = batch.counts ?? emptyImportCounts();
    return {
      id: String(batch._id),
      fileName: batch.fileName,
      channel: batch.channel,
      actor: batch.actor,
      createdAt: batch.createdAt.toISOString(),
      createdCount: batch.createdCount ?? 0,
      filledCount: batch.filledCount ?? 0,
      skippedCount:
        (counts["duplicate-email"] ?? 0) +
        (counts["duplicate-domain"] ?? 0) +
        (counts["duplicate-in-file"] ?? 0) +
        (counts.invalid ?? 0),
      undoneAt: batch.undoneAt?.toISOString(),
      undoneBy: batch.undoneBy,
      undoRemovedCount: batch.undoRemovedCount,
      undoKeptCount: batch.undoKeptCount,
    };
  });
}
