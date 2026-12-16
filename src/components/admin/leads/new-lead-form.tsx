"use client";

import Link from "next/link";
import { useActionState } from "react";

import { createLeadAction, type LeadFormState } from "@/app/admin/(panel)/leads/actions";
import { LeadContactFields, type LeadFieldValues } from "@/components/admin/leads/lead-fields";
import { adminButtonClass } from "@/components/admin/ui/button";
import { Field, FormMessage, inputClass, selectClass, textareaClass } from "@/components/admin/ui/form";
import { CardBody } from "@/components/admin/ui/page";
import { STATUS_LABELS, STATUS_VALUES } from "@/lib/agency-admin/labels";

const initialState: LeadFormState = { ok: true, message: "" };

/** `/admin/leads/new`. On success the action redirects to the new lead. */
export function NewLeadForm() {
  const [state, formAction, isPending] = useActionState(createLeadAction, initialState);
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};

  // Keyed on the echoed values: React's post-action form reset restores a
  // <select> to the option it was first rendered with, so remount to show them.
  return (
    <form key={JSON.stringify(values)} action={formAction} noValidate>
      <CardBody className="flex flex-col gap-6 py-6">
        <LeadContactFields
          idPrefix="new-lead"
          values={values as LeadFieldValues}
          errors={errors}
          duplicateId={state.duplicateId}
        />

        <div className="grid gap-4 border-t border-hairline pt-6 sm:grid-cols-2">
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
          <Field label="First note" htmlFor="new-lead-note" error={errors.note} hint="Optional. Private to the admin." className="sm:col-span-2">
            <textarea
              id="new-lead-note"
              name="note"
              rows={4}
              maxLength={2000}
              defaultValue={values.note}
              className={textareaClass}
            />
          </Field>
        </div>
      </CardBody>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline px-5 py-4">
        {!state.ok ? <FormMessage ok={false} message={state.message} className="mr-auto" /> : null}
        <Link href="/admin/leads" className={adminButtonClass({ variant: "ghost" })}>
          Cancel
        </Link>
        <button type="submit" disabled={isPending} className={adminButtonClass()}>
          {isPending ? "Adding…" : "Add lead"}
        </button>
      </div>
    </form>
  );
}
