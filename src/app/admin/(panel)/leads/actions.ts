"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import {
  addLeadNote,
  bulkChangeLeadStatus,
  changeLeadStatus,
  createManualLead,
  setLeadFollowUp,
  updateLeadDetails,
} from "@/lib/agency-admin/leads-repository";
import {
  fieldErrorsFrom,
  leadDetailsSchema,
  leadIdListSchema,
  leadIdSchema,
  leadNoteTextSchema,
  leadStatusValueSchema,
  newLeadSchema,
  optionalFollowUpDateSchema,
} from "@/lib/agency-admin/validation";
import { STATUS_LABELS } from "@/lib/agency-admin/labels";
import type { InquiryStatus } from "@/lib/models/inquiry";

/*
 * Every action here independently calls `authorizeAgencyAdminAction()`
 * first — same belt-and-suspenders rationale as the masterclass admin's
 * `actions.ts` (see that file's doc comment): a Server Action's POST isn't
 * guaranteed to route through the same path-matched `proxy.ts` that
 * protects a normal page load. Nothing below this check ever runs for an
 * unauthorized caller. See `src/lib/agency-admin/authorize.ts` for the
 * shared implementation (Round 4B: extracted here so clients/payments
 * actions reuse it too, instead of a second copy).
 */

export interface LeadActionResult {
  ok: boolean;
  message: string;
}

/**
 * Signature is `(id, prevState, formData)` — not just `(id, formData)` —
 * specifically so a client component can bind `id` with `.bind(null, id)`
 * and hand the result straight to `useActionState`, which requires an
 * action shaped `(prevState, formData)`. `prevState` itself is unused.
 */
export async function changeStatusAction(
  id: string,
  _prevState: LeadActionResult,
  formData: FormData,
): Promise<LeadActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idResult = leadIdSchema.safeParse(id);
  if (!idResult.success) return { ok: false, message: "Invalid lead." };

  const statusResult = leadStatusValueSchema.safeParse(formData.get("status"));
  if (!statusResult.success) return { ok: false, message: "Select a valid status." };

  const updated = await changeLeadStatus(idResult.data, statusResult.data as InquiryStatus, authorized.actor);
  if (!updated) return { ok: false, message: "Lead not found." };

  revalidateLead(idResult.data);

  return { ok: true, message: "Stage updated." };
}

export async function addNoteAction(
  id: string,
  _prevState: LeadActionResult,
  formData: FormData,
): Promise<LeadActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idResult = leadIdSchema.safeParse(id);
  if (!idResult.success) return { ok: false, message: "Invalid lead." };

  const textResult = leadNoteTextSchema.safeParse(formData.get("text"));
  if (!textResult.success) {
    return { ok: false, message: textResult.error.issues[0]?.message ?? "Invalid note." };
  }

  const updated = await addLeadNote(idResult.data, textResult.data, authorized.actor);
  if (!updated) return { ok: false, message: "Lead not found." };

  revalidateLead(idResult.data);

  return { ok: true, message: "Note added." };
}

function revalidateLead(id?: string) {
  if (id) revalidatePath(`/admin/leads/${id}`);
  revalidatePath("/admin/leads");
  revalidatePath("/admin/leads/board");
  revalidatePath("/admin");
}

/**
 * The board's drag-and-drop and "Move to…" menu. Plain arguments rather
 * than FormData: the board calls it directly inside a transition.
 */
export async function moveLeadAction(id: string, status: string): Promise<LeadActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idResult = leadIdSchema.safeParse(id);
  if (!idResult.success) return { ok: false, message: "Invalid lead." };

  const statusResult = leadStatusValueSchema.safeParse(status);
  if (!statusResult.success) return { ok: false, message: "Select a valid stage." };

  const updated = await changeLeadStatus(idResult.data, statusResult.data as InquiryStatus, authorized.actor);
  if (!updated) return { ok: false, message: "Lead not found. It may have been deleted." };

  revalidateLead(idResult.data);
  return { ok: true, message: "Moved." };
}

/**
 * The Leads table's bulk "Change stage": moves every selected lead to one
 * stage, each with its own timeline entry. The table asks for confirmation
 * before more than one lead; this re-checks the session and validates every
 * id regardless.
 */
export async function bulkChangeStageAction(ids: string[], status: string): Promise<LeadActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idsResult = leadIdListSchema.safeParse(ids);
  if (!idsResult.success) return { ok: false, message: idsResult.error.issues[0]?.message ?? "Invalid selection." };

  const statusResult = leadStatusValueSchema.safeParse(status);
  if (!statusResult.success) return { ok: false, message: "Select a valid stage." };

  const changed = await bulkChangeLeadStatus(idsResult.data, statusResult.data as InquiryStatus, authorized.actor);
  if (changed === 0) return { ok: false, message: "None of the selected leads exist any more." };

  revalidateLead();
  revalidatePath("/admin/follow-ups");
  revalidatePath("/admin/inbox-orders");
  revalidatePath("/admin/free-tools");
  return { ok: true, message: `${changed} ${changed === 1 ? "lead" : "leads"} moved to ${STATUS_LABELS[statusResult.data as InquiryStatus]}.` };
}

/** Sets the next follow-up from the `followUp` date field, or clears it when the field is empty or `clear` is submitted. */
export async function setFollowUpAction(
  id: string,
  _prevState: LeadActionResult,
  formData: FormData,
): Promise<LeadActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idResult = leadIdSchema.safeParse(id);
  if (!idResult.success) return { ok: false, message: "Invalid lead." };

  const clearing = formData.get("intent") === "clear";
  const dateResult = optionalFollowUpDateSchema.safeParse(clearing ? "" : (formData.get("followUp") ?? ""));
  if (!dateResult.success) return { ok: false, message: dateResult.error.issues[0]?.message ?? "Enter a valid date." };

  const found = await setLeadFollowUp(idResult.data, dateResult.data ?? null, authorized.actor);
  if (!found) return { ok: false, message: "Lead not found." };

  revalidateLead(idResult.data);
  return { ok: true, message: dateResult.data ? "Follow-up saved." : "Follow-up cleared." };
}

export interface LeadFormState {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
  duplicateId?: string;
  /** What was submitted, echoed back on failure: React resets a form after its action, and the inputs reset to these. */
  values?: Record<string, string>;
}

function submittedValues(formData: FormData, names: string[]): Record<string, string> {
  return Object.fromEntries(names.map((name) => [name, String(formData.get(name) ?? "")]));
}

const DETAIL_FIELDS = ["name", "email", "company", "website", "channel"];
const NEW_LEAD_FIELDS = [...DETAIL_FIELDS, "status", "nextFollowUp", "note"];

function readLeadDetails(formData: FormData) {
  return {
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    company: formData.get("company") ?? "",
    website: formData.get("website") ?? "",
    channel: formData.get("channel") ?? "",
  };
}

export async function updateLeadDetailsAction(
  id: string,
  _prevState: LeadFormState,
  formData: FormData,
): Promise<LeadFormState> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idResult = leadIdSchema.safeParse(id);
  if (!idResult.success) return { ok: false, message: "Invalid lead." };

  const values = submittedValues(formData, DETAIL_FIELDS);
  const parsed = leadDetailsSchema.safeParse(readLeadDetails(formData));
  if (!parsed.success) {
    return { ok: false, message: "Please fix the errors below.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const result = await updateLeadDetails(idResult.data, parsed.data, authorized.actor);
  if (!result.ok) {
    if (result.reason === "duplicate") {
      return {
        ok: false,
        message: "Another lead already uses this email.",
        fieldErrors: { email: "Another lead already uses this email." },
        duplicateId: result.duplicateId,
        values,
      };
    }
    return { ok: false, message: "Lead not found.", values };
  }

  revalidateLead(idResult.data);
  return { ok: true, message: result.changedFields.length > 0 ? "Details saved." : "Nothing changed." };
}

/** `/admin/leads/new`. On success, opens the new lead. */
export async function createLeadAction(_prevState: LeadFormState, formData: FormData): Promise<LeadFormState> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const values = submittedValues(formData, NEW_LEAD_FIELDS);
  const parsed = newLeadSchema.safeParse({
    ...readLeadDetails(formData),
    status: formData.get("status") ?? "NEW",
    nextFollowUp: formData.get("nextFollowUp") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) {
    return { ok: false, message: "Please fix the errors below.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const result = await createManualLead(parsed.data, authorized.actor);
  if (!result.ok) {
    return {
      ok: false,
      message: "A lead with this email already exists.",
      fieldErrors: { email: "A lead with this email already exists." },
      duplicateId: result.duplicateId,
      values,
    };
  }

  revalidateLead();
  redirect(`/admin/leads/${result.id}`);
}
