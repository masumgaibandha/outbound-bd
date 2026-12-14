import "server-only";

import { Schema, model, models } from "mongoose";

/**
 * The agency admin pipeline (Round 4A, `/admin/leads`; "REPLIED" added with
 * the CRM in Phase 1). Every document created before this pipeline existed
 * stored the literal string "NEW" and keeps working unchanged — each
 * addition is a superset of the old type, not a migration.
 */
export type InquiryStatus =
  | "NEW"
  | "CONTACTED"
  | "REPLIED"
  | "CALL_BOOKED"
  | "PROPOSAL_SENT"
  | "WON"
  | "LOST";

/**
 * "contact" is every submission through the original `/contact` form;
 * "agencies-landing" is the Round 2 `/agencies` white-label landing page;
 * "cold-email-landing" is the `/cold-email` landing page for B2B founders.
 * All are stored in this one collection (Round 4's admin lists them
 * together) — `source` is the discriminant a caller filters on. Defaults to
 * "contact" at the schema level, which covers every read through the
 * Mongoose model (a pre-Round-2 document has no `source` field stored at
 * all, and Mongoose applies schema defaults when hydrating a document
 * that's missing a field). That default does NOT cover a raw query filter
 * or a `.lean()` read, which is why `scripts/migrations/0002-backfill-inquiry-source.ts`
 * exists — see that file's doc comment.
 */
export type InquirySource =
  | FormInquirySource
  | "manual"
  | "import"
  | "workspace-waitlist"
  | "free-tool"
  /** An order request from /cold-email-inboxes (see `recordMailboxOrderLead()`). */
  | "mailbox-order";

/**
 * The public forms. "manual" (added in `/admin/leads/new`) and "import"
 * (CSV) are the CRM's own ways in. "workspace-waitlist" is the short
 * "Currently full, join the waitlist" form on the sending workspace add-on
 * (see `recordWaitlistLead()` in `lead-intake.ts`). "free-tool" is a
 * free tool's report request, e.g. the Email Deliverability Checker's PDF
 * (see `recordToolReportLead()`). "checker-popup" is the "Want a second
 * pair of eyes on your setup?" popup on the deliverability checker page
 * (email and domain only, see `/api/tools/checker-review`).
 */
export type FormInquirySource = "contact" | "agencies-landing" | "cold-email-landing" | "checker-popup";

/**
 * Where the lead came from as a sales channel (CRM, Phase 1) — separate
 * from `source`, which is how the record entered the database (which form,
 * added by hand, or a CSV import). Every form submission is "website-form";
 * staff pick the channel for a manual or imported lead.
 * `scripts/migrations/0003-crm-leads.ts` backfilled it on every document
 * that predates it, for the same raw-filter/`.lean()` reason 0002 exists.
 */
export type LeadChannel =
  | "website-form"
  | "cold-email"
  | "linkedin"
  | "upwork"
  | "fiverr"
  | "free-tool"
  | "referral"
  | "other";

/** First-touch ad/campaign attribution, captured client-side on landing — see src/lib/agency-attribution.ts. Only ever populated for the two landing-page sources; a contact-form submission has none of this. */
export interface InquiryAttribution {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  fbclid?: string;
  landingPath?: string;
}

/**
 * One entry per status transition, oldest first as stored. Legacy: since
 * the CRM (Phase 1) every status change and note is a `LeadActivity`
 * document instead (see `models/lead-activity.ts`); migration 0003 copied
 * these arrays there. Kept on old documents, no longer written.
 */
export interface InquiryStatusHistoryEntry {
  status: InquiryStatus;
  changedAt: Date;
}

/** Append-only private admin note. Legacy, like `statusHistory`: new notes are `LeadActivity` documents. */
export interface InquiryNote {
  text: string;
  createdAt: Date;
}

export interface InquiryDocument {
  source: InquirySource;
  channel: LeadChannel;
  name: string;
  email: string;
  /** Contact form, manual and imported leads. Absent for a landing-page lead. */
  company?: string;
  /**
   * "Company website" for the contact form, "agency website" for the
   * agencies landing form — same field, same normalizeWebsite() handling,
   * either way. Every public form still requires it (their Zod schemas);
   * only a manual or imported lead may lack one.
   */
  website?: string;
  /** Lowercased host of `website` (no "www."), else the email's domain unless it is a free mailbox. Used for duplicate checks. See `lead-domain.ts`. */
  domain?: string;
  /** Start of the Asia/Dhaka day the next follow-up is due. Absent when none is planned. */
  nextFollowUpAt?: Date;
  /**
   * Short machine labels, e.g. "workspace-waitlist" (see `LEAD_TAG_VALUES`
   * in `labels.ts`). Absent on every lead created before tags existed;
   * readers treat that as no tags.
   */
  tags?: string[];
  /** The free tool the lead came from, e.g. "deliverability-checker" (see `TOOL_LABELS`). */
  tool?: string;
  /** The tool result behind their latest report request (`ToolCheck.publicId`; the result itself expires after 24 hours). */
  toolResultId?: string;
  /** Ticked the optional marketing box on a free tool form. Only ever set to true; never cleared by a later unticked form. */
  marketingConsent?: boolean;
  marketingConsentAt?: Date;
  /** Set on every lead created by one CSV import, so that import can be undone. */
  importBatchId?: string;
  /** Contact-form only. */
  service?: string;
  /** Contact-form only. */
  targetMarket?: string;
  /** Contact-form only. */
  monthlyOutreachVolume?: string;
  /** Every form populates this — option sets differ (see BUDGET_RANGE_OPTIONS vs AGENCY_BUDGET_OPTIONS) but the field/semantics are shared. Absent on a manual or imported lead. */
  budgetRange?: string;
  /** Contact-form only. */
  currentOutreachSetup?: string;
  /** Contact-form only. */
  goals?: string;
  /** Agencies-landing only: how many active clients the agency runs. */
  activeClients?: string;
  /** Cold-email-landing only: the business's team size (see TEAM_SIZE_OPTIONS). */
  teamSize?: string;
  /** Both landing forms: agencies-landing uses AGENCY_NEED_OPTIONS, cold-email-landing uses COLD_EMAIL_NEED_OPTIONS. */
  need?: string;
  attribution?: InquiryAttribution;
  /** Always `true` for a form submission (the form schemas require it). Absent on a manual or imported lead, which never saw the form. */
  privacyConsent?: boolean;
  status: InquiryStatus;
  /** Empty for every document created before Round 4A, including legacy ones with no `source` at all — the admin UI shows "No status changes yet" rather than treating that as an error. */
  statusHistory: InquiryStatusHistoryEntry[];
  notes: InquiryNote[];
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}

const attributionSchema = new Schema<InquiryAttribution>(
  {
    utmSource: { type: String, trim: true },
    utmMedium: { type: String, trim: true },
    utmCampaign: { type: String, trim: true },
    utmContent: { type: String, trim: true },
    utmTerm: { type: String, trim: true },
    fbclid: { type: String, trim: true },
    landingPath: { type: String, trim: true },
  },
  { _id: false },
);

const statusHistorySchema = new Schema<InquiryStatusHistoryEntry>(
  {
    status: { type: String, required: true },
    changedAt: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false },
);

const noteSchema = new Schema<InquiryNote>(
  {
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false },
);

const inquirySchema = new Schema<InquiryDocument>(
  {
    source: { type: String, required: true, default: "contact" },
    channel: { type: String, required: true, default: "website-form" },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    company: { type: String, trim: true },
    website: { type: String, trim: true },
    domain: { type: String, trim: true, lowercase: true },
    nextFollowUpAt: { type: Date },
    importBatchId: { type: String },
    tags: { type: [String], default: undefined },
    tool: { type: String },
    toolResultId: { type: String },
    marketingConsent: { type: Boolean },
    marketingConsentAt: { type: Date },
    service: { type: String },
    targetMarket: { type: String, trim: true },
    monthlyOutreachVolume: { type: String },
    budgetRange: { type: String },
    currentOutreachSetup: { type: String, trim: true, default: "" },
    goals: { type: String, trim: true },
    activeClients: { type: String },
    teamSize: { type: String },
    need: { type: String },
    attribution: { type: attributionSchema },
    privacyConsent: { type: Boolean },
    status: { type: String, required: true, default: "NEW" },
    statusHistory: { type: [statusHistorySchema], default: [] },
    notes: { type: [noteSchema], default: [] },
    ipAddress: { type: String },
  },
  { timestamps: true },
);

inquirySchema.index({ ipAddress: 1, createdAt: -1 });
// Contact-form duplicate check: same email + company within the window.
inquirySchema.index({ email: 1, company: 1, createdAt: -1 });
// Agencies-landing duplicate check: same email within the window, scoped to
// that source (an agencies lead has no `company` to key on the way the
// contact form's index above does).
inquirySchema.index({ email: 1, source: 1, createdAt: -1 });
// /admin/leads filters (Round 4A).
inquirySchema.index({ createdAt: -1 });
inquirySchema.index({ status: 1, createdAt: -1 });
inquirySchema.index({ source: 1, createdAt: -1 });
// CRM (Phase 1): follow-up queue, duplicate checks, channel filter, import undo.
inquirySchema.index({ nextFollowUpAt: 1, status: 1 });
inquirySchema.index({ domain: 1 });
inquirySchema.index({ channel: 1, createdAt: -1 });
inquirySchema.index({ importBatchId: 1 }, { sparse: true });
inquirySchema.index({ tags: 1, createdAt: -1 }, { sparse: true });

export const Inquiry =
  models.Inquiry ?? model<InquiryDocument>("Inquiry", inquirySchema);
