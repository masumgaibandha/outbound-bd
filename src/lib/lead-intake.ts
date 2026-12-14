import "server-only";

import {
  activeClientsLabel,
  budgetLabel,
  CLOSED_STATUSES,
  needLabel,
  outreachVolumeLabel,
  serviceLabel,
  teamSizeLabel,
} from "@/lib/agency-admin/labels";
import { leadDomain } from "@/lib/agency-admin/lead-domain";
import {
  Inquiry,
  type FormInquirySource,
  type InquiryAttribution,
} from "@/lib/models/inquiry";
import { LeadActivity, WEBSITE_ACTOR } from "@/lib/models/lead-activity";

/**
 * Where every website form submission becomes a lead (`/api/inquiries` and
 * the landing-page routes). One person keeps one history: when the email
 * already belongs to an open lead (any stage but Won or Lost), the
 * submission is merged into it as a "form-resubmitted" activity instead of
 * creating a second lead. The merge only fills fields the lead doesn't
 * have yet, so nothing staff edited is overwritten, and it never changes the
 * stage. A Won or Lost lead is history: a new submission starts a new lead.
 *
 * The callers' own 5-minute duplicate check (an accidental double submit
 * creating two leads) still runs first; this adds the same guard for
 * merges, keyed on the activity, so a double submit doesn't log two
 * activities either.
 */

/** The fields a form may send. Each form sends a subset. */
export interface FormLeadFields {
  name: string;
  email: string;
  company?: string;
  website?: string;
  service?: string;
  targetMarket?: string;
  monthlyOutreachVolume?: string;
  budgetRange?: string;
  currentOutreachSetup?: string;
  goals?: string;
  need?: string;
  activeClients?: string;
  teamSize?: string;
  privacyConsent?: boolean;
}

export interface FormLeadInput {
  source: FormInquirySource;
  fields: FormLeadFields;
  attribution?: InquiryAttribution;
  ipAddress: string;
  now?: Date;
}

/**
 * `id` is the lead. `submissionId` is unique to this one submission: the
 * new lead's id when one was created (a brand-new lead has no timeline
 * entry; the timeline draws its creation from the lead itself), else the
 * id of the timeline entry this submission wrote. The admin notification
 * keys its Resend idempotency key on it, never on the lead id: a second
 * submission merged into the same open lead must notify again.
 */
export type FormLeadResult =
  | { outcome: "created"; id: string; submissionId: string; createdAt: Date }
  | { outcome: "merged"; id: string; submissionId: string; createdAt: Date }
  | { outcome: "duplicate" };

const DUPLICATE_WINDOW_MS = 5 * 60 * 1000;

// Fields filled on merge only when the lead has no value yet. Name and email
// are never touched: the lead already has both.
const FILLABLE_FIELDS = [
  "company",
  "website",
  "service",
  "targetMarket",
  "monthlyOutreachVolume",
  "budgetRange",
  "currentOutreachSetup",
  "goals",
  "need",
  "activeClients",
  "teamSize",
] as const satisfies readonly (keyof FormLeadFields)[];

function isBlank(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

/** What they sent this time, with readable labels, for the timeline entry. Only the fields this form sent. */
function submissionDetails(
  source: FormInquirySource,
  fields: FormLeadFields,
): Record<string, string> {
  const entries: [string, string | undefined][] = [
    ["source", source],
    ["Name", fields.name],
    ["Company", fields.company],
    ["Website", fields.website],
    ["Service", fields.service ? serviceLabel(fields.service) : undefined],
    ["Need", fields.need ? needLabel(source, fields.need) : undefined],
    [
      "Budget",
      fields.budgetRange ? budgetLabel(fields.budgetRange) : undefined,
    ],
    ["Target market", fields.targetMarket],
    [
      "Monthly outreach volume",
      fields.monthlyOutreachVolume
        ? outreachVolumeLabel(fields.monthlyOutreachVolume)
        : undefined,
    ],
    ["Current outreach setup", fields.currentOutreachSetup],
    [
      "Active clients",
      fields.activeClients
        ? activeClientsLabel(fields.activeClients)
        : undefined,
    ],
    ["Team size", fields.teamSize ? teamSizeLabel(fields.teamSize) : undefined],
    ["Goals", fields.goals],
  ];
  return Object.fromEntries(
    entries.filter((entry): entry is [string, string] => !isBlank(entry[1])),
  );
}

export async function recordFormLead({
  source,
  fields,
  attribution,
  ipAddress,
  now = new Date(),
}: FormLeadInput): Promise<FormLeadResult> {
  const email = fields.email.trim().toLowerCase();

  const open = await Inquiry.findOne({
    email,
    status: { $nin: CLOSED_STATUSES },
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!open) {
    const created = await Inquiry.create({
      ...fields,
      email,
      attribution,
      source,
      channel: "website-form",
      domain: leadDomain(fields.website, email),
      status: "NEW",
      ipAddress,
    });
    return {
      outcome: "created",
      id: String(created._id),
      submissionId: String(created._id),
      createdAt: created.createdAt,
    };
  }

  const recentMerge = await LeadActivity.exists({
    leadId: open._id,
    type: "form-resubmitted",
    "details.source": source,
    createdAt: { $gte: new Date(now.getTime() - DUPLICATE_WINDOW_MS) },
  });
  if (recentMerge) return { outcome: "duplicate" };

  const fill: Record<string, unknown> = {};
  for (const field of FILLABLE_FIELDS) {
    const incoming = fields[field];
    if (!isBlank(incoming) && isBlank((open as Record<string, unknown>)[field]))
      fill[field] = incoming;
  }
  if (fields.privacyConsent === true && open.privacyConsent !== true)
    fill.privacyConsent = true;
  // First-touch attribution: keep the original campaign if the lead has one.
  if (attribution && !open.attribution) fill.attribution = attribution;
  if (isBlank(open.domain)) {
    const domain = leadDomain(
      (fill.website as string | undefined) ?? open.website,
      email,
    );
    if (domain) fill.domain = domain;
  }

  // Always bump updatedAt, so the lead rises in "recently updated" views even when nothing was empty.
  await Inquiry.updateOne(
    { _id: open._id },
    { $set: { ...fill, updatedAt: now } },
    { timestamps: false },
  );

  const activity = await LeadActivity.create({
    leadId: open._id,
    type: "form-resubmitted",
    actor: WEBSITE_ACTOR,
    details: submissionDetails(source, fields),
    changedFields: Object.keys(fill).filter(
      (key) => key !== "domain" && key !== "attribution",
    ),
    ipAddress,
    createdAt: now,
  });

  return {
    outcome: "merged",
    id: String(open._id),
    submissionId: String(activity._id),
    createdAt: open.createdAt,
  };
}

export const WORKSPACE_WAITLIST_TAG = "workspace-waitlist";

export interface WaitlistLeadInput {
  name: string;
  email: string;
  company: string;
  ipAddress: string;
  now?: Date;
}

/**
 * A "join the waitlist" signup from the sending workspace add-on, shown
 * when workspaces or the lead pool are full or the add-on is paused. Same
 * one-person-one-history rule as `recordFormLead()`: an open lead with the
 * same email gets the `workspace-waitlist` tag and a "waitlist-joined"
 * activity (filling only an empty company); otherwise a new lead is
 * created with the tag. Either way the activity is written, so the
 * timeline shows when they joined. A second signup within 5 minutes is a
 * duplicate and writes nothing.
 */
export async function recordWaitlistLead({
  name,
  email: rawEmail,
  company,
  ipAddress,
  now = new Date(),
}: WaitlistLeadInput): Promise<FormLeadResult> {
  const email = rawEmail.trim().toLowerCase();
  const details = { Name: name, Company: company };

  const open = await Inquiry.findOne({ email, status: { $nin: CLOSED_STATUSES } })
    .sort({ createdAt: -1 })
    .lean();

  if (!open) {
    const created = await Inquiry.create({
      name,
      email,
      company,
      source: "workspace-waitlist",
      channel: "website-form",
      domain: leadDomain(undefined, email),
      tags: [WORKSPACE_WAITLIST_TAG],
      status: "NEW",
      ipAddress,
      createdAt: now,
    });
    await LeadActivity.create({
      leadId: created._id,
      type: "waitlist-joined",
      actor: WEBSITE_ACTOR,
      details,
      createdAt: now,
    });
    return { outcome: "created", id: String(created._id), submissionId: String(created._id), createdAt: created.createdAt };
  }

  const recent = await LeadActivity.exists({
    leadId: open._id,
    type: "waitlist-joined",
    createdAt: { $gte: new Date(now.getTime() - DUPLICATE_WINDOW_MS) },
  });
  if (recent) return { outcome: "duplicate" };

  const fill: Record<string, unknown> = {};
  if (isBlank(open.company) && !isBlank(company)) fill.company = company;
  await Inquiry.updateOne(
    { _id: open._id },
    { $set: { ...fill, updatedAt: now }, $addToSet: { tags: WORKSPACE_WAITLIST_TAG } },
    { timestamps: false },
  );
  const activity = await LeadActivity.create({
    leadId: open._id,
    type: "waitlist-joined",
    actor: WEBSITE_ACTOR,
    details,
    changedFields: Object.keys(fill),
    // Counted by the per-IP rate limit, like a form resubmission.
    ipAddress,
    createdAt: now,
  });
  return { outcome: "merged", id: String(open._id), submissionId: String(activity._id), createdAt: open.createdAt };
}

export interface ToolReportLeadInput {
  name: string;
  email: string;
  /** e.g. "deliverability-checker". */
  tool: string;
  /** Human name of the tool, for the timeline. */
  toolName: string;
  /** `ToolCheck.publicId` of the result the report was built from. */
  toolResultId: string;
  /** The domain they checked. */
  domain: string;
  /** "72/100", or "not scored". */
  scoreLabel: string;
  marketingConsent: boolean;
  ipAddress: string;
  now?: Date;
}

/**
 * A free tool report request (the deliverability checker's PDF). Creates a
 * lead (channel "free-tool", source "free-tool") or, when an open lead has
 * the same email, updates it: the latest `toolResultId` always, `tool` and
 * `domain` only when empty, and never its channel, so the lead keeps where
 * it first came from. Marketing consent is only ever set, never cleared.
 * Either way a "tool-report" activity records the tool, domain and score.
 */
export async function recordToolReportLead(input: ToolReportLeadInput): Promise<{ id: string; outcome: "created" | "merged" }> {
  const now = input.now ?? new Date();
  const email = input.email.trim().toLowerCase();
  const details = {
    Tool: input.toolName,
    Domain: input.domain,
    Score: input.scoreLabel,
    "Result id": input.toolResultId,
    "Marketing consent": input.marketingConsent ? "Yes" : "No",
  };
  const consent = input.marketingConsent ? { marketingConsent: true, marketingConsentAt: now } : {};

  const open = await Inquiry.findOne({ email, status: { $nin: CLOSED_STATUSES } })
    .sort({ createdAt: -1 })
    .lean();

  if (!open) {
    const created = await Inquiry.create({
      name: input.name,
      email,
      source: "free-tool",
      channel: "free-tool",
      tool: input.tool,
      toolResultId: input.toolResultId,
      domain: input.domain,
      status: "NEW",
      ipAddress: input.ipAddress,
      ...consent,
      createdAt: now,
    });
    await LeadActivity.create({ leadId: created._id, type: "tool-report", actor: WEBSITE_ACTOR, details, createdAt: now });
    return { id: String(created._id), outcome: "created" };
  }

  const fill: Record<string, unknown> = {};
  if (isBlank(open.tool)) fill.tool = input.tool;
  if (isBlank(open.domain)) fill.domain = input.domain;
  if (input.marketingConsent && open.marketingConsent !== true) Object.assign(fill, consent);
  await Inquiry.updateOne(
    { _id: open._id },
    { $set: { ...fill, toolResultId: input.toolResultId, updatedAt: now } },
    { timestamps: false },
  );
  await LeadActivity.create({
    leadId: open._id,
    type: "tool-report",
    actor: WEBSITE_ACTOR,
    details,
    changedFields: Object.keys(fill).filter((key) => key !== "marketingConsentAt"),
    createdAt: now,
  });
  return { id: String(open._id), outcome: "merged" };
}

export const MAILBOX_ORDER_TAG = "mailbox-order";

export interface MailboxOrderLeadInput {
  name: string;
  email: string;
  company: string;
  website: string;
  /** The order's reference, "MO-XXXXXX". */
  reference: string;
  /** The timeline entry's details: see `orderActivityDetails()`. */
  details: Record<string, string>;
  ipAddress: string;
  now?: Date;
}

export type MailboxOrderLeadResult =
  | { outcome: "created" | "merged"; id: string; reference: string; createdAt: Date }
  /** A repeat of an order this lead sent within 5 minutes: nothing written, `reference` is the earlier order's. */
  | { outcome: "duplicate"; id: string; reference: string };

/**
 * An order request from /cold-email-inboxes. Same one-person-one-history
 * rule as `recordFormLead()`: when an open lead (not Won or Lost) has the
 * same email, the order is added to it, filling only an empty company,
 * website or domain, adding the `mailbox-order` tag and never changing
 * its stage. Otherwise a new lead is created (source and tag
 * `mailbox-order`, stage New). Either way the order itself is one
 * "mailbox-order" timeline entry, so a lead can hold several orders.
 *
 * A second order from the same lead within 5 minutes with the same totals
 * is treated as a double submit: nothing is written and the earlier
 * order's reference is returned.
 */
export async function recordMailboxOrderLead(input: MailboxOrderLeadInput): Promise<MailboxOrderLeadResult> {
  const now = input.now ?? new Date();
  const email = input.email.trim().toLowerCase();

  const open = await Inquiry.findOne({ email, status: { $nin: CLOSED_STATUSES } })
    .sort({ createdAt: -1 })
    .lean();

  if (!open) {
    const created = await Inquiry.create({
      name: input.name,
      email,
      company: input.company,
      website: input.website,
      source: "mailbox-order",
      channel: "website-form",
      domain: leadDomain(input.website, email),
      tags: [MAILBOX_ORDER_TAG],
      status: "NEW",
      ipAddress: input.ipAddress,
      createdAt: now,
    });
    await LeadActivity.create({
      leadId: created._id,
      type: "mailbox-order",
      actor: WEBSITE_ACTOR,
      details: input.details,
      createdAt: now,
    });
    return { outcome: "created", id: String(created._id), reference: input.reference, createdAt: created.createdAt };
  }

  const recent = await LeadActivity.findOne({
    leadId: open._id,
    type: "mailbox-order",
    "details.firstInvoiceCents": input.details.firstInvoiceCents,
    "details.Total inboxes": input.details["Total inboxes"],
    createdAt: { $gte: new Date(now.getTime() - DUPLICATE_WINDOW_MS) },
  })
    .sort({ createdAt: -1 })
    .lean<{ details?: Record<string, string> }>();
  if (recent?.details?.Reference) {
    return { outcome: "duplicate", id: String(open._id), reference: recent.details.Reference };
  }

  const fill: Record<string, unknown> = {};
  if (isBlank(open.company) && !isBlank(input.company)) fill.company = input.company;
  if (isBlank(open.website) && !isBlank(input.website)) fill.website = input.website;
  if (isBlank(open.domain)) {
    const domain = leadDomain((fill.website as string | undefined) ?? open.website, email);
    if (domain) fill.domain = domain;
  }
  await Inquiry.updateOne(
    { _id: open._id },
    { $set: { ...fill, updatedAt: now }, $addToSet: { tags: MAILBOX_ORDER_TAG } },
    { timestamps: false },
  );
  await LeadActivity.create({
    leadId: open._id,
    type: "mailbox-order",
    actor: WEBSITE_ACTOR,
    details: input.details,
    changedFields: Object.keys(fill).filter((key) => key !== "domain"),
    // Counted by the per-IP rate limit, like a form resubmission.
    ipAddress: input.ipAddress,
    createdAt: now,
  });
  return { outcome: "merged", id: String(open._id), reference: input.reference, createdAt: open.createdAt };
}
