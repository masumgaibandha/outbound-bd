"use client";

import { useActionState, useId, useState } from "react";

import { deletePaymentAction, updatePaymentAction } from "@/app/admin/(panel)/payments/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { Field, FormMessage, inputClass, selectClass } from "@/components/admin/ui/form";
import { PAYMENT_METHOD_LABELS, PAYMENT_TYPE_LABELS } from "@/lib/agency-admin/clients-labels";
import { formatCents } from "@/lib/agency-admin/money";
import { PAYMENT_METHOD_VALUES, PAYMENT_TYPE_VALUES } from "@/lib/agency-admin/payments-validation";
import type { PaymentListRow } from "@/lib/agency-admin/payments-repository";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";

const initialState = { ok: true, message: "" };

/** One payment, rendered as a row with inline edit and a confirmed delete — used on both `/admin/payments` and a client's own payment list. `showClient` controls whether the client's company name is shown (redundant on a single client's own page). */
export function PaymentRow({ payment, showClient = true }: { payment: PaymentListRow; showClient?: boolean }) {
  const [editing, setEditing] = useState(false);
  const fid = `payment-${payment.id}${useId().replace(/:/g, "")}`;
  const [updateState, updateAction, isUpdating] = useActionState(
    updatePaymentAction.bind(null, payment.id),
    initialState,
  );
  const [deleteState, deleteAction, isDeleting] = useActionState(
    deletePaymentAction.bind(null, payment.id),
    initialState,
  );

  if (deleteState.ok && deleteState.message) {
    return <p className="px-5 py-3 text-sm text-ink-muted">{deleteState.message}</p>;
  }

  if (editing) {
    return (
      <form action={updateAction} className="bg-canvas px-5 py-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Amount (USD)" htmlFor={`${fid}-amount-usd`}>
            <input
              id={`${fid}-amount-usd`}
              type="number"
              name="amountCents"
              required
              min="0.01"
              step="0.01"
              defaultValue={(payment.amountCents / 100).toFixed(2)}
              className={inputClass}
            />
          </Field>
          <Field label="Date paid" htmlFor={`${fid}-date-paid`}>
            <input
              id={`${fid}-date-paid`}
              type="date"
              name="paidAt"
              required
              defaultValue={utcInstantToDhakaDateOnly(payment.paidAt)}
              className={inputClass}
            />
          </Field>
          <Field label="Method" htmlFor={`${fid}-method`}>
            <select
              id={`${fid}-method`}
              name="method"
              required
              defaultValue={payment.method}
              className={selectClass}
            >
              {PAYMENT_METHOD_VALUES.map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABELS[method]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Type" htmlFor={`${fid}-type`}>
            <select
              id={`${fid}-type`}
              name="type"
              required
              defaultValue={payment.type}
              className={selectClass}
            >
              {PAYMENT_TYPE_VALUES.map((type) => (
                <option key={type} value={type}>
                  {PAYMENT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Reference (optional)" htmlFor={`${fid}-reference-optional`}>
            <input
              id={`${fid}-reference-optional`}
              type="text"
              name="reference"
              defaultValue={payment.reference ?? ""}
              className={inputClass}
            />
          </Field>
          <Field label="Note (optional)" htmlFor={`${fid}-note-optional`}>
            <input
              id={`${fid}-note-optional`}
              type="text"
              name="note"
              defaultValue={payment.note ?? ""}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={isUpdating} className={adminButtonClass({ size: "sm" })}>
            {isUpdating ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={() => setEditing(false)} className={adminButtonClass({ variant: "ghost", size: "sm" })}>
            Cancel
          </button>
          <FormMessage ok={updateState.ok} message={updateState.message} />
        </div>
      </form>
    );
  }

  return (
    <div
      data-testid="payment-row"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 text-sm transition-colors hover:bg-canvas"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
        <span className="w-24 shrink-0 text-ink-muted tabular-nums">{utcInstantToDhakaDateOnly(payment.paidAt)}</span>
        {showClient ? <span className="min-w-0 font-semibold text-ink">{payment.clientCompany}</span> : null}
        <span className="font-semibold text-ink tabular-nums">{formatCents(payment.amountCents)}</span>
        <span className="text-ink-muted">{PAYMENT_METHOD_LABELS[payment.method]}</span>
        <span className="rounded-full bg-canvas-alt px-2 py-0.5 text-xs font-medium text-ink-muted">
          {PAYMENT_TYPE_LABELS[payment.type]}
        </span>
        {payment.reference ? <span className="text-xs text-ink-muted">Ref: {payment.reference}</span> : null}
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setEditing(true)} className={adminButtonClass({ variant: "ghost", size: "sm" })}>
          Edit
        </button>
        <form
          action={(formData) => {
            if (window.confirm("Delete this payment? This cannot be undone.")) {
              deleteAction(formData);
            }
          }}
        >
          <button
            type="submit"
            disabled={isDeleting}
            className={adminButtonClass({ variant: "danger", size: "sm" })}
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </form>
      </div>
      {deleteState.message && !deleteState.ok ? (
        <FormMessage ok={false} message={deleteState.message} className="w-full" />
      ) : null}
    </div>
  );
}

