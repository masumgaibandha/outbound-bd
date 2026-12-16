"use client";

import { useActionState } from "react";

import { addNoteAction } from "@/app/admin/(panel)/leads/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage, textareaClass } from "@/components/admin/ui/form";

const initialState = { ok: true, message: "" };

/** Note composer above the timeline. React clears the textarea after each submit. */
export function LeadNoteForm({ id }: { id: string }) {
  const [state, formAction, isPending] = useActionState(addNoteAction.bind(null, id), initialState);

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <label htmlFor={`note-${id}`} className="sr-only">
        Add a private note
      </label>
      <textarea
        id={`note-${id}`}
        name="text"
        required
        maxLength={2000}
        rows={3}
        placeholder="Add a private note: a call summary, what they replied, the next step…"
        className={textareaClass}
      />
      <div className="flex items-center justify-between gap-3">
        <FormMessage ok={state.ok} message={state.message} className="text-xs" />
        <button type="submit" disabled={isPending} className={adminButtonClass({ size: "sm", className: "ml-auto" })}>
          {isPending ? "Adding…" : "Add note"}
        </button>
      </div>
    </form>
  );
}
