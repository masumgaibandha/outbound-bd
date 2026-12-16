"use server";

import { revalidatePath } from "next/cache";

import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import { recordLeadActivity } from "@/lib/agency-admin/lead-activity-repository";
import {
  addClientNote,
  createClient,
  findClientById,
  updateClient,
  updateClientWorkspace,
} from "@/lib/agency-admin/clients-repository";
import {
  clientIdSchema,
  clientNoteTextSchema,
  clientWorkspaceInputSchema,
  createClientInputSchema,
  updateClientInputSchema,
} from "@/lib/agency-admin/clients-validation";
import { refreshWorkspaceCapacity } from "@/lib/infrastructure/refresh-workspace-capacity";
import { dollarsStringToCents } from "@/lib/agency-admin/money";
import { fieldErrorsFrom, leadIdSchema } from "@/lib/agency-admin/validation";

/**
 * `monthlyAmountCents`/`setupAmountCents` arrive from the form as dollars
 * strings — see `dollarsStringToCents`'s own doc comment for why this must
 * never be `Number(dollars) * 100`. `NaN` (an empty/malformed field, or an
 * amount `dollarsStringToCents` rejects) is passed through to the zod
 * schema deliberately — `moneyCentsSchema`/`optionalMoneyCentsSchema`
 * reject a non-integer with their own field-level message, so the error
 * the operator sees is about the amount field specifically.
 */
function readAmountCents(raw: FormDataEntryValue | null): number {
  if (raw === null) return NaN;
  return dollarsStringToCents(String(raw)) ?? NaN;
}

/*
 * Every action here independently calls `authorizeAgencyAdminAction()`
 * first — see `src/lib/agency-admin/authorize.ts` and `leads/actions.ts`'s
 * own doc comment for why. Nothing below that check ever runs for an
 * unauthorized or cross-origin caller.
 */

export interface ClientActionResult {
  ok: boolean;
  message: string;
  clientId?: string;
  /** The first problem per field, keyed by input name, shown beside each field. */
  fieldErrors?: Record<string, string>;
  /** `true` when `createClientAction` found (rather than created) the client — see `createClient()`'s own doc comment. */
  alreadyExisted?: boolean;
}

function readCreateClientForm(formData: FormData) {
  const setupRaw = formData.get("setupAmountCents");
  return createClientInputSchema.safeParse({
    name: formData.get("name"),
    company: formData.get("company"),
    email: formData.get("email"),
    website: formData.get("website"),
    plan: formData.get("plan"),
    monthlyAmountCents: readAmountCents(formData.get("monthlyAmountCents")),
    setupAmountCents: setupRaw && String(setupRaw).trim() !== "" ? readAmountCents(setupRaw) : undefined,
    billingDayOfMonth: Number(formData.get("billingDayOfMonth")),
    startDate: formData.get("startDate"),
  });
}

/**
 * `sourceInquiryId` is bound by the calling client component
 * (`.bind(null, sourceInquiryId)`), never read from `formData` — this is
 * what stops a client-side form from forging which lead it's linked to.
 * `null` for the standalone "Add client" form; a lead id string for the
 * WON-lead conversion form on that lead's detail page.
 */
export async function createClientAction(
  sourceInquiryId: string | null,
  _prevState: ClientActionResult,
  formData: FormData,
): Promise<ClientActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  if (sourceInquiryId !== null) {
    const idResult = leadIdSchema.safeParse(sourceInquiryId);
    if (!idResult.success) return { ok: false, message: "Invalid lead." };
  }

  const parsed = readCreateClientForm(formData);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please fix the errors below.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const { client, alreadyExisted } = await createClient(parsed.data, sourceInquiryId);

  if (sourceInquiryId && !alreadyExisted) {
    await recordLeadActivity({
      leadId: sourceInquiryId,
      type: "converted",
      actor: authorized.actor,
      details: { clientId: client.id },
    });
  }

  revalidatePath("/admin/clients");
  revalidatePath("/admin");
  if (sourceInquiryId) revalidatePath(`/admin/leads/${sourceInquiryId}`);

  return {
    ok: true,
    message: alreadyExisted ? "A client already exists for this lead." : "Client created.",
    clientId: client.id,
    alreadyExisted,
  };
}

export async function updateClientAction(
  id: string,
  _prevState: ClientActionResult,
  formData: FormData,
): Promise<ClientActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idResult = clientIdSchema.safeParse(id);
  if (!idResult.success) return { ok: false, message: "Invalid client." };

  const setupRaw = formData.get("setupAmountCents");
  const endDateRaw = formData.get("endDate");
  const parsed = updateClientInputSchema.safeParse({
    name: formData.get("name"),
    company: formData.get("company"),
    email: formData.get("email"),
    website: formData.get("website"),
    plan: formData.get("plan"),
    monthlyAmountCents: readAmountCents(formData.get("monthlyAmountCents")),
    setupAmountCents: setupRaw && String(setupRaw).trim() !== "" ? readAmountCents(setupRaw) : undefined,
    billingDayOfMonth: Number(formData.get("billingDayOfMonth")),
    startDate: formData.get("startDate"),
    endDate: endDateRaw && String(endDateRaw).trim() !== "" ? endDateRaw : undefined,
    status: formData.get("status"),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please fix the errors below.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const updated = await updateClient(idResult.data, parsed.data);
  if (!updated) return { ok: false, message: "Client not found." };

  revalidatePath(`/admin/clients/${idResult.data}`);
  revalidatePath("/admin/clients");
  revalidatePath("/admin");
  // Ending or reopening a client with a workspace frees or takes one.
  if (updated.sendingWorkspace?.assigned) refreshWorkspaceCapacity();

  return { ok: true, message: "Client updated." };
}

export async function addClientNoteAction(
  id: string,
  _prevState: ClientActionResult,
  formData: FormData,
): Promise<ClientActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idResult = clientIdSchema.safeParse(id);
  if (!idResult.success) return { ok: false, message: "Invalid client." };

  const textResult = clientNoteTextSchema.safeParse(formData.get("text"));
  if (!textResult.success) {
    return { ok: false, message: textResult.error.issues[0]?.message ?? "Invalid note." };
  }

  const updated = await addClientNote(idResult.data, textResult.data);
  if (!updated) return { ok: false, message: "Client not found." };

  revalidatePath(`/admin/clients/${idResult.data}`);

  return { ok: true, message: "Note added." };
}

/**
 * The client's sending workspace card: assigned or not, the workspace
 * name, and the active leads allocated. Every save refreshes workspace
 * capacity, so the public add-on opens or shows the waitlist right away.
 */
export async function updateClientWorkspaceAction(
  id: string,
  _prevState: ClientActionResult,
  formData: FormData,
): Promise<ClientActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const idResult = clientIdSchema.safeParse(id);
  if (!idResult.success) return { ok: false, message: "Invalid client." };

  const leadsRaw = String(formData.get("activeLeads") ?? "").trim().replace(/,/g, "");
  const nameRaw = formData.get("name");
  const parsed = clientWorkspaceInputSchema.safeParse({
    assigned: formData.get("assigned") === "on",
    name: typeof nameRaw === "string" && nameRaw.trim() !== "" ? nameRaw : undefined,
    activeLeads: /^\d+$/.test(leadsRaw) ? Number(leadsRaw) : Number.NaN,
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please fix the errors below." };
  }

  const existing = await findClientById(idResult.data);
  if (!existing) return { ok: false, message: "Client not found." };

  await updateClientWorkspace(idResult.data, parsed.data);

  revalidatePath(`/admin/clients/${idResult.data}`);
  refreshWorkspaceCapacity();

  return { ok: true, message: parsed.data.assigned ? "Workspace saved." : "Workspace released." };
}
