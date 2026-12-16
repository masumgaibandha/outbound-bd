"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef } from "react";

import { createPaymentAction, type PaymentActionResult } from "@/app/admin/(panel)/payments/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { Field, FormMessage, SaveBar, inputClass, selectClass } from "@/components/admin/ui/form";
import { useSubmitKeepingValues } from "@/components/admin/ui/use-submit-keeping-values";
import { PAYMENT_METHOD_LABELS, PAYMENT_TYPE_LABELS } from "@/lib/agency-admin/clients-labels";
import { PAYMENT_METHOD_VALUES, PAYMENT_TYPE_VALUES } from "@/lib/agency-admin/payments-validation";

const initialState: PaymentActionResult = { ok: true, message: "" };

/**
 * Records one payment for a client: one column. After a payment is
 * recorded the form clears for the next one; a refused save keeps what
 * was typed and shows each problem under its field. `page` (the
 * `/admin/payments/new` page) puts Save in the sticky save bar; inline (a
 * client's page) it sits under the fields.
 */
export function RecordPaymentForm({ clientId, page = false }: { clientId: string; page?: boolean }) {
  const [state, formAction] = useActionState(createPaymentAction.bind(null, clientId), initialState);
  const { onSubmit, isPending } = useSubmitKeepingValues(formAction);
  const errors = state.fieldErrors ?? {};
  const formRef = useRef<HTMLFormElement>(null);
  const fid = `payment-new${useId().replace(/:/g, "")}`;

  useEffect(() => {
    if (state.ok && state.message) formRef.current?.reset();
  }, [state]);

  const submit = (
    <button type="submit" disabled={isPending} className={adminButtonClass()}>
      {isPending ? "Recording…" : "Record payment"}
    </button>
  );

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex max-w-xl flex-col gap-4">
      <Field label="Amount (USD)" htmlFor={`${fid}-amount-usd`} error={errors.amountCents}>
        <input
          id={`${fid}-amount-usd`}
          type="number"
          name="amountCents"
          aria-invalid={errors.amountCents ? true : undefined}
          required
          min="0.01"
          step="0.01"
          className={inputClass}
        />
      </Field>
      <Field label="Date paid" htmlFor={`${fid}-date-paid`} error={errors.paidAt}>
        <input
          id={`${fid}-date-paid`}
          type="date"
          name="paidAt"
          aria-invalid={errors.paidAt ? true : undefined}
          required
          defaultValue={new Date().toISOString().slice(0, 10)}
          className={inputClass}
        />
      </Field>
      <Field label="Method" htmlFor={`${fid}-method`} error={errors.method}>
        <select id={`${fid}-method`} name="method"
          aria-invalid={errors.method ? true : undefined} required defaultValue="" className={selectClass}>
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
      <Field label="Type" htmlFor={`${fid}-type`} error={errors.type}>
        <select id={`${fid}-type`} name="type"
          aria-invalid={errors.type ? true : undefined} required defaultValue="" className={selectClass}>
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
      <Field label="Reference or invoice number (optional)" htmlFor={`${fid}-reference-or-invoice-number-optional`} error={errors.reference}>
        <input id={`${fid}-reference-or-invoice-number-optional`} type="text" name="reference"
          aria-invalid={errors.reference ? true : undefined} className={inputClass} />
      </Field>
      <Field label="Note (optional)" htmlFor={`${fid}-note-optional`} error={errors.note}>
        <input id={`${fid}-note-optional`} type="text" name="note"
          aria-invalid={errors.note ? true : undefined} className={inputClass} />
      </Field>

      {page ? (
        <SaveBar message={<FormMessage ok={state.ok} message={state.message} />}>
          <Link href="/admin/payments" className={adminButtonClass({ variant: "ghost" })}>
            Cancel
          </Link>
          {submit}
        </SaveBar>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {submit}
          <FormMessage ok={state.ok} message={state.message} />
        </div>
      )}
    </form>
  );
}

