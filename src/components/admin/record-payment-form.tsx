"use client";

import { useActionState, useId, useRef } from "react";

import { createPaymentAction } from "@/app/admin/(panel)/payments/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { Field, FormMessage, inputClass, selectClass } from "@/components/admin/ui/form";
import { PAYMENT_METHOD_LABELS, PAYMENT_TYPE_LABELS } from "@/lib/agency-admin/clients-labels";
import { PAYMENT_METHOD_VALUES, PAYMENT_TYPE_VALUES } from "@/lib/agency-admin/payments-validation";

const initialState = { ok: true, message: "" };

export function RecordPaymentForm({ clientId }: { clientId: string }) {
  const [state, formAction, isPending] = useActionState(createPaymentAction.bind(null, clientId), initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const fid = `payment-new${useId().replace(/:/g, "")}`;

  return (
    <form
      ref={formRef}
      action={async (formData) => {
        await formAction(formData);
        formRef.current?.reset();
      }}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
    >
      <Field label="Amount (USD)" htmlFor={`${fid}-amount-usd`}>
        <input
          id={`${fid}-amount-usd`}
          type="number"
          name="amountCents"
          required
          min="0.01"
          step="0.01"
          className={inputClass}
        />
      </Field>
      <Field label="Date paid" htmlFor={`${fid}-date-paid`}>
        <input
          id={`${fid}-date-paid`}
          type="date"
          name="paidAt"
          required
          defaultValue={new Date().toISOString().slice(0, 10)}
          className={inputClass}
        />
      </Field>
      <Field label="Method" htmlFor={`${fid}-method`}>
        <select id={`${fid}-method`} name="method" required defaultValue="" className={selectClass}>
          <option value="" disabled>
            Select a method
          </option>
          {PAYMENT_METHOD_VALUES.map((method) => (
            <option key={method} value={method}>
              {PAYMENT_METHOD_LABELS[method]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Type" htmlFor={`${fid}-type`}>
        <select id={`${fid}-type`} name="type" required defaultValue="" className={selectClass}>
          <option value="" disabled>
            Select a type
          </option>
          {PAYMENT_TYPE_VALUES.map((type) => (
            <option key={type} value={type}>
              {PAYMENT_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Reference or invoice number (optional)" htmlFor={`${fid}-reference-or-invoice-number-optional`}>
        <input id={`${fid}-reference-or-invoice-number-optional`} type="text" name="reference" className={inputClass} />
      </Field>
      <Field label="Note (optional)" htmlFor={`${fid}-note-optional`}>
        <input id={`${fid}-note-optional`} type="text" name="note" className={inputClass} />
      </Field>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={isPending} className={adminButtonClass()}>
          {isPending ? "Recording…" : "Record payment"}
        </button>
        <FormMessage ok={state.ok} message={state.message} />
      </div>
    </form>
  );
}

