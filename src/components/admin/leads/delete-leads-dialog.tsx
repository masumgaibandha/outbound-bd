"use client";

import Link from "next/link";

import { adminButtonClass } from "@/components/admin/ui/button";
import { ConfirmDialog } from "@/components/admin/ui/confirm-dialog";
import { FormMessage } from "@/components/admin/ui/form";

const leadsWord = (count: number) => (count === 1 ? "lead" : "leads");

/** The dialog's main line, also used by its tests. */
export function deleteLeadsWarning(count: number): string {
  return `This permanently deletes ${count} ${leadsWord(count)} and ${count === 1 ? "its" : "their"} notes, timeline and order history. This can't be undone.`;
}

/**
 * The confirmation before deleting leads, from the lead page (one lead) or
 * the Leads table's bulk actions (the selection). Leads a client was made
 * from can't be deleted: the dialog says so, and when every lead asked for
 * is one of them it offers only Close. The server checks all of this
 * again; this only tells the admin before they confirm.
 */
export function DeleteLeadsDialog({
  open,
  deletableCount,
  convertedCount,
  clientHref,
  pending,
  result,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  /** Leads that will be deleted. */
  deletableCount: number;
  /** Leads that were converted to a client and are kept. */
  convertedCount: number;
  /** The client a single converted lead became, linked from the dialog. */
  clientHref?: string;
  pending: boolean;
  /** The action's answer when it refused, e.g. an ended session. */
  result: { ok: boolean; message: string };
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const single = deletableCount + convertedCount === 1;

  if (deletableCount === 0) {
    return (
      <ConfirmDialog
        open={open}
        onCancel={onCancel}
        title={single ? "This lead can't be deleted" : "These leads can't be deleted"}
        footer={
          <>
            {clientHref ? (
              <Link href={clientHref} className={adminButtonClass({ variant: "secondary" })}>
                Open the client
              </Link>
            ) : null}
            <button type="button" data-autofocus onClick={onCancel} className={adminButtonClass({ variant: "secondary" })}>
              Close
            </button>
          </>
        }
      >
        <p>
          {single
            ? "This lead was converted to a client, so it can't be deleted. The client keeps a link to the lead it came from."
            : `All ${convertedCount} selected leads were converted to a client, so they can't be deleted.`}
        </p>
      </ConfirmDialog>
    );
  }

  return (
    <ConfirmDialog
      open={open}
      onCancel={onCancel}
      busy={pending}
      title={`Delete ${deletableCount} ${leadsWord(deletableCount)}?`}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            onClick={onCancel}
            disabled={pending}
            className={adminButtonClass({ variant: "secondary" })}
          >
            Cancel
          </button>
          <button type="button" onClick={onConfirm} disabled={pending} className={adminButtonClass()}>
            {pending ? "Deleting…" : `Delete ${deletableCount} ${leadsWord(deletableCount)}`}
          </button>
        </>
      }
    >
      <p className="font-medium text-ink">{deleteLeadsWarning(deletableCount)}</p>
      {convertedCount > 0 ? (
        <p>
          {convertedCount} of the selected leads {convertedCount === 1 ? "was" : "were"} converted to a client and will
          be skipped.
        </p>
      ) : null}
      <FormMessage ok={result.ok} message={result.message} />
    </ConfirmDialog>
  );
}
