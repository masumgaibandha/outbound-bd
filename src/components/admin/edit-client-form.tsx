"use client";

import { useActionState, useId } from "react";

import { updateClientAction } from "@/app/admin/(panel)/clients/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { Field, FormMessage, inputClass, selectClass } from "@/components/admin/ui/form";
import { CLIENT_PLAN_LABELS, CLIENT_STATUS_LABELS } from "@/lib/agency-admin/clients-labels";
import { CLIENT_PLAN_VALUES, CLIENT_STATUS_VALUES } from "@/lib/agency-admin/clients-validation";
import type { ClientDetail } from "@/lib/agency-admin/clients-repository";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";

const initialState = { ok: true, message: "" };

export function EditClientForm({ client }: { client: ClientDetail }) {
  const [state, formAction, isPending] = useActionState(updateClientAction.bind(null, client.id), initialState);
  const fid = `client-edit${useId().replace(/:/g, "")}`;

  return (
    // Keyed on the saved values: React resets an uncontrolled form after its
    // action, and a select doesn't pick up a changed defaultValue on reset.
    <form
      key={JSON.stringify([client.plan, client.status, client.monthlyAmountCents, client.setupAmountCents, client.billingDayOfMonth, client.startDate, client.endDate, client.name, client.company, client.email, client.website])}
      action={formAction}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
    >
      <Field label="Name" htmlFor={`${fid}-name`}>
        <input
          id={`${fid}-name`}
          type="text"
          name="name"
          required
          defaultValue={client.name}
          className={inputClass}
        />
      </Field>
      <Field label="Company or agency name" htmlFor={`${fid}-company-or-agency-name`}>
        <input
          id={`${fid}-company-or-agency-name`}
          type="text"
          name="company"
          required
          defaultValue={client.company}
          className={inputClass}
        />
      </Field>
      <Field label="Email" htmlFor={`${fid}-email`}>
        <input
          id={`${fid}-email`}
          type="email"
          name="email"
          required
          defaultValue={client.email}
          className={inputClass}
        />
      </Field>
      <Field label="Website" htmlFor={`${fid}-website`}>
        <input
          id={`${fid}-website`}
          type="text"
          name="website"
          required
          defaultValue={client.website}
          className={inputClass}
        />
      </Field>
      <Field label="Plan" htmlFor={`${fid}-plan`}>
        <select
          id={`${fid}-plan`}
          name="plan"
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
      <Field label="Status" htmlFor={`${fid}-status`}>
        <select
          id={`${fid}-status`}
          name="status"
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
      <Field label="Monthly amount (USD)" htmlFor={`${fid}-monthly-amount-usd`}>
        <input
          id={`${fid}-monthly-amount-usd`}
          type="number"
          name="monthlyAmountCents"
          required
          min="0.01"
          step="0.01"
          defaultValue={(client.monthlyAmountCents / 100).toFixed(2)}
          className={inputClass}
        />
      </Field>
      <Field label="Setup amount (USD, optional)" htmlFor={`${fid}-setup-amount-usd-optional`}>
        <input
          id={`${fid}-setup-amount-usd-optional`}
          type="number"
          name="setupAmountCents"
          min="0"
          step="0.01"
          defaultValue={client.setupAmountCents !== undefined ? (client.setupAmountCents / 100).toFixed(2) : ""}
          className={inputClass}
        />
      </Field>
      <Field label="Billing day of month (1 to 28)" htmlFor={`${fid}-billing-day-of-month-to`}>
        <input
          id={`${fid}-billing-day-of-month-to`}
          type="number"
          name="billingDayOfMonth"
          required
          min="1"
          max="28"
          step="1"
          defaultValue={client.billingDayOfMonth}
          className={inputClass}
        />
      </Field>
      <Field label="Start date" htmlFor={`${fid}-start-date`}>
        <input
          id={`${fid}-start-date`}
          type="date"
          name="startDate"
          required
          defaultValue={utcInstantToDhakaDateOnly(client.startDate)}
          className={inputClass}
        />
      </Field>
      <Field label="End date (optional)" htmlFor={`${fid}-end-date-optional`}>
        <input
          id={`${fid}-end-date-optional`}
          type="date"
          name="endDate"
          defaultValue={client.endDate ? utcInstantToDhakaDateOnly(client.endDate) : ""}
          className={inputClass}
        />
      </Field>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={isPending} className={adminButtonClass()}>
          {isPending ? "Saving…" : "Save changes"}
        </button>
        <FormMessage ok={state.ok} message={state.message} />
      </div>
    </form>
  );
}

