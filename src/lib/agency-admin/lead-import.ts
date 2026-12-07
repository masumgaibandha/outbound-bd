import { z } from "zod";

import {
  MANUAL_CHANNEL_VALUES,
  STATUS_LABELS,
  STATUS_VALUES,
} from "@/lib/agency-admin/labels";
import type { InquiryStatus } from "@/lib/models/inquiry";

/**
 * Shared, client-safe definitions for the CSV lead import at
 * /admin/leads/import: the fields a column can map to, header guessing,
 * limits, and the schema the server re-checks every request against.
 * The browser reads and maps the file; the server classifies and writes.
 */

export const MAX_IMPORT_FILE_BYTES = 1024 * 1024;
export const MAX_IMPORT_ROWS = 2000;
/** Rows written per insertMany call. */
export const IMPORT_WRITE_CHUNK = 250;
/** Rows listed one by one in the dry-run result; the counts always cover every row. */
export const IMPORT_PREVIEW_ROWS = 300;

export const IMPORT_FIELDS = [
  "email",
  "name",
  "firstName",
  "lastName",
  "company",
  "website",
  "stage",
  "note",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const IMPORT_FIELD_LABELS: Record<ImportField, string> = {
  email: "Email",
  name: "Full name",
  firstName: "First name",
  lastName: "Last name",
  company: "Company",
  website: "Website",
  stage: "Stage",
  note: "Note",
};

export const IMPORT_FIELD_HINTS: Partial<Record<ImportField, string>> = {
  email: "Required. Rows without a valid email are skipped.",
  name: "Or map first and last name instead.",
  stage:
    "Optional. Text like “Contacted” or “Replied”; anything else imports as New.",
  note: "Optional. Added to the lead's timeline as a note.",
};

// Header names seen in common exports (Apollo, LinkedIn Sales Navigator, Instantly, spreadsheets), lowercased with non-letters removed.
const HEADER_GUESSES: Record<ImportField, string[]> = {
  email: [
    "email",
    "emailaddress",
    "workemail",
    "businessemail",
    "mail",
    "contactemail",
  ],
  name: ["name", "fullname", "contactname", "contact", "person"],
  firstName: ["firstname", "first", "givenname"],
  lastName: ["lastname", "last", "surname", "familyname"],
  company: [
    "company",
    "companyname",
    "organization",
    "organisation",
    "account",
    "accountname",
    "business",
  ],
  website: [
    "website",
    "companywebsite",
    "url",
    "domain",
    "companydomain",
    "site",
    "web",
  ],
  stage: ["stage", "status", "leadstatus", "pipelinestage"],
  note: ["note", "notes", "comment", "comments", "description"],
};

const normalizeHeader = (header: string) =>
  header.toLowerCase().replace(/[^a-z]/g, "");

/** Column index per field, guessed from the header row; each column is used at most once. */
export function guessMapping(
  headers: string[],
): Partial<Record<ImportField, number>> {
  const mapping: Partial<Record<ImportField, number>> = {};
  const used = new Set<number>();
  for (const field of IMPORT_FIELDS) {
    const index = headers.findIndex(
      (header, i) =>
        !used.has(i) && HEADER_GUESSES[field].includes(normalizeHeader(header)),
    );
    if (index >= 0) {
      mapping[field] = index;
      used.add(index);
    }
  }
  return mapping;
}

const STAGE_BY_TEXT = new Map<string, InquiryStatus>(
  STATUS_VALUES.flatMap((status) => [
    [normalizeHeader(status), status],
    [normalizeHeader(STATUS_LABELS[status]), status],
  ]),
);
STAGE_BY_TEXT.set("booked", "CALL_BOOKED");
STAGE_BY_TEXT.set("meetingbooked", "CALL_BOOKED");
STAGE_BY_TEXT.set("proposal", "PROPOSAL_SENT");
STAGE_BY_TEXT.set("closedwon", "WON");
STAGE_BY_TEXT.set("closedlost", "LOST");

/** A stage from free text, or undefined when it isn't one we know. */
export function stageFromText(
  text: string | undefined,
): InquiryStatus | undefined {
  if (!text) return undefined;
  return STAGE_BY_TEXT.get(normalizeHeader(text));
}

const cell = (max: number) => z.string().max(max).optional();

export const importRowSchema = z.object({
  email: cell(320),
  name: cell(200),
  firstName: cell(120),
  lastName: cell(120),
  company: cell(300),
  website: cell(500),
  stage: cell(60),
  note: cell(4000),
});
export type ImportRow = z.infer<typeof importRowSchema>;

export const IMPORT_EMAIL_DUPLICATE_ACTIONS = ["skip", "fill-empty"] as const;
export type ImportEmailDuplicateAction =
  (typeof IMPORT_EMAIL_DUPLICATE_ACTIONS)[number];

export const importRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  channel: z.enum(MANUAL_CHANNEL_VALUES as [string, ...string[]]),
  onEmailDuplicate: z.enum(IMPORT_EMAIL_DUPLICATE_ACTIONS),
  skipDomainDuplicates: z.boolean(),
  rows: z
    .array(importRowSchema)
    .min(1, "The file has no rows to import.")
    .max(MAX_IMPORT_ROWS, `Import at most ${MAX_IMPORT_ROWS} rows at a time.`),
});
export type ImportRequest = z.infer<typeof importRequestSchema>;

export type ImportRowOutcome =
  | "new"
  | "fill-empty"
  | "duplicate-email"
  | "duplicate-domain"
  | "duplicate-in-file"
  | "invalid";

export const IMPORT_OUTCOME_LABELS: Record<ImportRowOutcome, string> = {
  new: "New lead",
  "fill-empty": "Fills empty fields on an existing lead",
  "duplicate-email": "Skipped: email is already a lead",
  "duplicate-domain": "Skipped: company is already a lead",
  "duplicate-in-file": "Skipped: email appears earlier in the file",
  invalid: "Skipped: invalid",
};

export interface ImportPreviewRow {
  /** 1-based data row number (the header is row 0). */
  row: number;
  email: string;
  name: string;
  outcome: ImportRowOutcome;
  /** Why it was skipped, or what was adjusted (unknown stage, unusable website). */
  reason?: string;
  existingLeadId?: string;
}

export type ImportCounts = Record<ImportRowOutcome, number>;

export interface ImportPreview {
  counts: ImportCounts;
  rows: ImportPreviewRow[];
  totalRows: number;
}

export const emptyImportCounts = (): ImportCounts => ({
  new: 0,
  "fill-empty": 0,
  "duplicate-email": 0,
  "duplicate-domain": 0,
  "duplicate-in-file": 0,
  invalid: 0,
});
