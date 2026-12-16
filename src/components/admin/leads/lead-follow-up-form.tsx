"use client";

import { useActionState } from "react";

import { setFollowUpAction, type LeadActionResult } from "@/app/admin/(panel)/leads/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage, inputClass } from "@/components/admin/ui/form";

const initialState: LeadActionResult = { ok: true, message: "" };

/** Pick the next follow-up day (Asia/Dhaka) or clear it. `current` is `YYYY-MM-DD` or empty. */
export function LeadFollowUpForm({ id, current }: { id: string; current: string }) {
  const [state, formAction, isPending] = useActionState(setFollowUpAction.bind(null, id), initialState);

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <label htmlFor={`follow-up-${id}`} className="sr-only">
        Next follow-up date
      </label>
      <div className="flex gap-2">
        <input
          id={`follow-up-${id}`}
          type="date"
          name="followUp"
          defaultValue={current}
          key={current}
          className={inputClass}
        />
        <button type="submit" name="intent" value="save" disabled={isPending} className={adminButtonClass({ variant: "secondary" })}>
          Save
        </button>
      </div>
      <div className="flex min-h-5 items-center justify-between gap-2">
        <FormMessage ok={state.ok} message={state.message} className="text-xs" />
        {current ? (
          <button
            type="submit"
            name="intent"
            value="clear"
            disabled={isPending}
            className="ml-auto text-xs font-medium text-ink-muted hover:text-error"
          >
            Clear
          </button>
        ) : null}
      </div>
    </form>
  );
}
