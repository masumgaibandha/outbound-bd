"use client";

import { useActionState, useRef } from "react";

import { addClientNoteAction } from "@/app/admin/(panel)/clients/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage, textareaClass } from "@/components/admin/ui/form";

const initialState = { ok: true, message: "" };

export function ClientNoteForm({ id }: { id: string }) {
  const [state, formAction, isPending] = useActionState(addClientNoteAction.bind(null, id), initialState);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      action={async (formData) => {
        await formAction(formData);
        formRef.current?.reset();
      }}
      className="flex flex-col gap-2"
    >
      <textarea
        name="text"
        required
        maxLength={2000}
        rows={3}
        aria-label="Private note"
        placeholder="Add a private note: what was agreed, what to remember next time…"
        className={textareaClass}
      />
      <div className="flex flex-wrap items-center justify-end gap-3">
        <FormMessage ok={state.ok} message={state.message} />
        <button type="submit" disabled={isPending} className={adminButtonClass({ size: "sm" })}>
          {isPending ? "Adding…" : "Add note"}
        </button>
      </div>
    </form>
  );
}
