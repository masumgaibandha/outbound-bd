"use client";

import { useActionState } from "react";

import { updateLeadDetailsAction, type LeadFormState } from "@/app/admin/(panel)/leads/actions";
import { LeadContactFields, type LeadFieldValues } from "@/components/admin/leads/lead-fields";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage } from "@/components/admin/ui/form";

const initialState: LeadFormState = { ok: true, message: "" };

/** "Edit details" on the lead page, inside a disclosure so it stays out of the way. */
export function LeadDetailsForm({ id, values }: { id: string; values: LeadFieldValues }) {
  const [state, formAction, isPending] = useActionState(updateLeadDetailsAction.bind(null, id), initialState);
  const shown = state.values ? (state.values as LeadFieldValues) : values;

  // Keyed on the shown values: React's post-action form reset restores a
  // <select> to the option it was first rendered with, so remount to show them.
  return (
    <form key={JSON.stringify(shown)} action={formAction} noValidate className="flex flex-col gap-4">
      <LeadContactFields
        idPrefix={`lead-${id}`}
        values={shown}
        errors={state.fieldErrors}
        duplicateId={state.duplicateId}
        channelChoices="all"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={isPending} className={adminButtonClass({ size: "sm" })}>
          {isPending ? "Saving…" : "Save details"}
        </button>
        <FormMessage ok={state.ok} message={state.message} />
      </div>
    </form>
  );
}
