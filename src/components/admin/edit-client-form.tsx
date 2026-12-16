"use client";

import { useActionState, useId } from "react";

import type { ClientActionResult } from "@/app/admin/(panel)/clients/actions";

import { updateClientAction } from "@/app/admin/(panel)/clients/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { useSubmitKeepingValues } from "@/components/admin/ui/use-submit-keeping-values";
import { Field, FormMessage, inputClass, selectClass } from "@/components/admin/ui/form";
import { CLIENT_PLAN_LABELS, CLIENT_STATUS_LABELS } from "@/lib/agency-admin/clients-labels";
import { CLIENT_PLAN_VALUES, CLIENT_STATUS_VALUES } from "@/lib/agency-admin/clients-validation";
import type { ClientDetail } from "@/lib/agency-admin/clients-repository";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";

const initialState: ClientActionResult = { ok: true, message: "" };

/**
 * "Edit details" on a client's page: one column, so it fits the rail. A
 * refused save keeps what was typed and shows each problem under its field.
 */
export function EditClientForm({ client }: { client: ClientDetail }) {
  const [state, formAction] = useActionState(updateClientAction.bind(null, client.id), initialState);
  const { onSubmit, isPending } = useSubmitKeepingValues(formAction);
  const errors = state.fieldErrors ?? {};
  const fid = `client-edit${useId().replace(/:/g, "")}`;

  return (
    // Keyed on the saved values, so a successful save shows them as the new defaults.
    <form
      key={JSON.stringify([client.plan, client.status, client.monthlyAmountCents, client.setupAmountCents, client.billingDayOfMonth, client.startDate, client.endDate, client.name, client.company, client.email, client.website])}
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
    >
      <Field label="Name" htmlFor={`${fid}-name`} error={errors.name}>
        <input
          id={`${fid}-name`}
          type="text"
          name="name"
          aria-invalid={errors.name ? true : undefined}
          required
          defaultValue={client.name}
          className={inputClass}
        />
      </Field>
      <Field label="Company or agency name" htmlFor={`${fid}-company-or-agency-name`} error={errors.company}>
        <input
          id={`${fid}-company-or-agency-name`}
          type="text"
          name="company"
          aria-invalid={errors.company ? true : undefined}
          required
          defaultValue={client.company}
          className={inputClass}
        />
      </Field>
      <Field label="Email" htmlFor={`${fid}-email`} error={errors.email}>
        <input
          id={`${fid}-email`}
          type="email"
          name="email"
          aria-invalid={errors.email ? true : undefined}
          required
          defaultValue={client.email}
          className={inputClass}
        />
      </Field>
      <Field label="Website" htmlFor={`${fid}-website`} error={errors.website}>
        <input
          id={`${fid}-website`}
          type="text"
          name="website"
          aria-invalid={errors.website ? true : undefined}
          required
          defaultValue={client.website}
          className={inputClass}
        />
      </Field>
      <Field label="Plan" htmlFor={`${fid}-plan`} error={errors.plan}>
        <select
          id={`${fid}-plan`}
          name="plan"
          aria-invalid={errors.plan ? true : undefined}
          required
          defaultValue={client.plan}
          className={selectClass}
        >
          {CLIENT_PLAN_VALUES.map((plan) => (
            <option key={plan} value={plan}>
              {CLIENT_PLAN_LABELS[plan]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Status" htmlFor={`${fid}-status`} error={errors.status}>
        <select
          id={`${fid}-status`}
          name="status"
          aria-invalid={errors.status ? true : undefined}
          required
          defaultValue={client.status}
          className={selectClass}
        >
          {CLIENT_STATUS_VALUES.map((status) => (
            <option key={status} value={status}>
              {CLIENT_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Monthly amount (USD)" htmlFor={`${fid}-monthly-amount-usd`} error={errors.monthlyAmountCents}>
        <input
          id={`${fid}-monthly-amount-usd`}
          type="number"
          name="monthlyAmountCents"
          aria-invalid={errors.monthlyAmountCents ? true : undefined}
          required
          min="0.01"
          step="0.01"
          defaultValue={(client.monthlyAmountCents / 100).toFixed(2)}
          className={inputClass}
        />
      </Field>
      <Field label="Setup amount (USD, optional)" htmlFor={`${fid}-setup-amount-usd-optional`} error={errors.setupAmountCents}>
        <input
          id={`${fid}-setup-amount-usd-optional`}
          type="number"
          name="setupAmountCents"
          aria-invalid={errors.setupAmountCents ? true : undefined}
          min="0"
          step="0.01"
          defaultValue={client.setupAmountCents !== undefined ? (client.setupAmountCents / 100).toFixed(2) : ""}
          className={inputClass}
        />
      </Field>
      <Field label="Billing day of month (1 to 28)" htmlFor={`${fid}-billing-day-of-month-to`} error={errors.billingDayOfMonth}>
        <input
          id={`${fid}-billing-day-of-month-to`}
          type="number"
          name="billingDayOfMonth"
          aria-invalid={errors.billingDayOfMonth ? true : undefined}
          required
          min="1"
          max="28"
          step="1"
          defaultValue={client.billingDayOfMonth}
          className={inputClass}
        />
      </Field>
      <Field label="Start date" htmlFor={`${fid}-start-date`} error={errors.startDate}>
        <input
          id={`${fid}-start-date`}
          type="date"
          name="startDate"
          aria-invalid={errors.startDate ? true : undefined}
          required
          defaultValue={utcInstantToDhakaDateOnly(client.startDate)}
          className={inputClass}
        />
      </Field>
      <Field label="End date (optional)" htmlFor={`${fid}-end-date-optional`} error={errors.endDate}>
        <input
          id={`${fid}-end-date-optional`}
          type="date"
          name="endDate"
          aria-invalid={errors.endDate ? true : undefined}
          defaultValue={client.endDate ? utcInstantToDhakaDateOnly(client.endDate) : ""}
          className={inputClass}
        />
      </Field>

      <div className="flex flex-wrap items-center gap-3 border-t border-hairline pt-4">
        <button type="submit" disabled={isPending} className={adminButtonClass()}>
          {isPending ? "Saving…" : "Save changes"}
        </button>
        <FormMessage ok={state.ok} message={state.message} />
      </div>
    </form>
  );
}

