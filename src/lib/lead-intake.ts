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

export type FormLeadResult =
  | { outcome: "created"; id: string; createdAt: Date }
  | { outcome: "merged"; id: string; createdAt: Date }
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

  await LeadActivity.create({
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

  return { outcome: "merged", id: String(open._id), createdAt: open.createdAt };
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
    return { outcome: "created", id: String(created._id), createdAt: created.createdAt };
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
  await LeadActivity.create({
    leadId: open._id,
    type: "waitlist-joined",
    actor: WEBSITE_ACTOR,
    details,
    changedFields: Object.keys(fill),
    // Counted by the per-IP rate limit, like a form resubmission.
    ipAddress,
    createdAt: now,
  });
  return { outcome: "merged", id: String(open._id), createdAt: open.createdAt };
}
