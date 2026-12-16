"use client";

import { useActionState } from "react";

import { changeStatusAction } from "@/app/admin/(panel)/leads/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage, selectClass } from "@/components/admin/ui/form";
import { STATUS_LABELS, STATUS_VALUES } from "@/lib/agency-admin/labels";
import type { InquiryStatus } from "@/lib/models/inquiry";

const initialState = { ok: true, message: "" };

export function LeadStatusForm({ id, currentStatus }: { id: string; currentStatus: InquiryStatus }) {
  const [state, formAction, isPending] = useActionState(changeStatusAction.bind(null, id), initialState);

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <label htmlFor={`stage-${id}`} className="sr-only">
        Stage
      </label>
      <div className="flex gap-2">
        <select id={`stage-${id}`} name="status" defaultValue={currentStatus} key={currentStatus} className={selectClass}>
          {STATUS_VALUES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <button type="submit" disabled={isPending} className={adminButtonClass()}>
          {isPending ? "Saving…" : "Update"}
        </button>
      </div>
      <FormMessage ok={state.ok} message={state.message} className="text-xs" />
    </form>
  );
}
