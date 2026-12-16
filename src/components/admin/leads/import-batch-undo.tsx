"use client";

import { useActionState, useState } from "react";

import {
  undoImportAction,
  type UndoImportResult,
} from "@/app/admin/(panel)/leads/import/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage } from "@/components/admin/ui/form";

const initialState: UndoImportResult = { ok: true, message: "" };

/** Undo for one import, with an inline "are you sure" step instead of a browser dialog. */
export function ImportBatchUndo({
  batchId,
  createdCount,
}: {
  batchId: string;
  createdCount: number;
}) {
  const [state, formAction, isPending] = useActionState(
    undoImportAction.bind(null, batchId),
    initialState,
  );
  const [confirming, setConfirming] = useState(false);

  if (state.ok && state.message)
    return <FormMessage ok message={state.message} className="text-xs" />;

  if (!confirming) {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={adminButtonClass({ variant: "ghost", size: "sm" })}
        >
          Undo
        </button>
        {!state.ok ? (
          <FormMessage ok={false} message={state.message} className="text-xs" />
        ) : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-end gap-2">
      <p className="max-w-64 text-right text-xs text-ink-muted">
        Removes the {createdCount} lead{createdCount === 1 ? "" : "s"} it added,
        except any you&apos;ve worked on, and clears what it filled in.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className={adminButtonClass({ variant: "ghost", size: "sm" })}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className={adminButtonClass({ variant: "danger", size: "sm" })}
        >
          {isPending ? "Undoing…" : "Yes, undo"}
        </button>
      </div>
    </form>
  );
}
