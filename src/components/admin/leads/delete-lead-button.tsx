"use client";

import { useState, useTransition } from "react";

import { deleteLeadAction } from "@/app/admin/(panel)/leads/actions";
import { DeleteLeadsDialog } from "@/components/admin/leads/delete-leads-dialog";
import { adminButtonClass } from "@/components/admin/ui/button";

/**
 * "Delete lead" in the lead page header's More menu. Opens the
 * confirmation dialog; for a lead that became a client the dialog only
 * explains why it can't be deleted. On success the action opens the Leads
 * list itself.
 */
export function DeleteLeadButton({ id, clientId }: { id: string; clientId: string | null }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string }>({ ok: true, message: "" });
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const outcome = await deleteLeadAction(id);
      // Only reached when the action refused: on success it redirects.
      setResult(outcome);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setResult({ ok: true, message: "" });
          setOpen(true);
        }}
        className={adminButtonClass({ variant: "ghost", className: "text-error hover:text-error" })}
      >
        Delete lead
      </button>
      <DeleteLeadsDialog
        open={open}
        deletableCount={clientId ? 0 : 1}
        convertedCount={clientId ? 1 : 0}
        clientHref={clientId ? `/admin/clients/${clientId}` : undefined}
        pending={pending}
        result={result}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
