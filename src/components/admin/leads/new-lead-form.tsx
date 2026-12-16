"use client";

import Link from "next/link";
import { useActionState } from "react";

import { createLeadAction, type LeadFormState } from "@/app/admin/(panel)/leads/actions";
import { LeadContactFields, type LeadFieldValues } from "@/components/admin/leads/lead-fields";
import { adminButtonClass } from "@/components/admin/ui/button";
import { Field, FormMessage, FormSection, SaveBar, inputClass, selectClass, textareaClass } from "@/components/admin/ui/form";
import { STATUS_LABELS, STATUS_VALUES } from "@/lib/agency-admin/labels";

const initialState: LeadFormState = { ok: true, message: "" };

/**
 * `/admin/leads/new`: one column in three parts (contact, pipeline, first
 * note) and Save in the sticky save bar. On success the action redirects
 * to the new lead; a refused save shows each problem under its field and
 * keeps what was typed (the action echoes the values back).
 */
export function NewLeadForm() {
  const [state, formAction, isPending] = useActionState(createLeadAction, initialState);
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};

  // Keyed on the echoed values: React's post-action form reset restores a
  // <select> to the option it was first rendered with, so remount to show them.
  return (
    <form key={JSON.stringify(values)} action={formAction} noValidate className="flex flex-col gap-8">
      <FormSection
        title="Contact"
        description="An email that is already a lead is refused, so one person's history stays in one place."
      >
        <LeadContactFields
          idPrefix="new-lead"
          values={values as LeadFieldValues}
          errors={errors}
          duplicateId={state.duplicateId}
        />
      </FormSection>

      <FormSection title="Pipeline">
        <Field label="Stage" htmlFor="new-lead-status" error={errors.status}>
          <select id="new-lead-status" name="status" defaultValue={values.status || "NEW"} className={selectClass}>
            {STATUS_VALUES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Next follow-up" htmlFor="new-lead-follow-up" error={errors.nextFollowUp} hint="Optional">
          <input
            id="new-lead-follow-up"
            name="nextFollowUp"
            type="date"
            defaultValue={values.nextFollowUp}
            aria-invalid={errors.nextFollowUp ? true : undefined}
            className={inputClass}
          />
        </Field>
      </FormSection>

      <FormSection title="First note">
        <Field label="Note" htmlFor="new-lead-note" error={errors.note} hint="Optional. Private to the admin.">
          <textarea
            id="new-lead-note"
            name="note"
            rows={4}
            maxLength={2000}
            defaultValue={values.note}
            className={textareaClass}
          />
        </Field>
      </FormSection>

      <SaveBar message={!state.ok ? <FormMessage ok={false} message={state.message} /> : null} className="mt-0">
        <Link href="/admin/leads" className={adminButtonClass({ variant: "ghost" })}>
          Cancel
        </Link>
        <button type="submit" disabled={isPending} className={adminButtonClass()}>
          {isPending ? "Adding…" : "Add lead"}
        </button>
      </SaveBar>
    </form>
  );
}
