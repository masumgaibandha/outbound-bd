"use client";

import { useActionState, useId } from "react";

import { updateClientWorkspaceAction } from "@/app/admin/(panel)/clients/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { checkboxClass, Field, FormMessage, inputClass } from "@/components/admin/ui/form";
import type { ClientSendingWorkspace } from "@/lib/models/client";

const initialState = { ok: true, message: "" };

/**
 * The client's sending workspace: assigned or not, its ReachInbox name and
 * the active leads it is allocated. `defaultActiveLeads` (the infrastructure
 * block's per-workspace figure, 5,000 by default) prefills a client that
 * never had a workspace.
 */
export function ClientWorkspaceForm({
  clientId,
  workspace,
  defaultActiveLeads,
}: {
  clientId: string;
  workspace: ClientSendingWorkspace | undefined;
  defaultActiveLeads: number;
}) {
  const [state, formAction, isPending] = useActionState(updateClientWorkspaceAction.bind(null, clientId), initialState);
  const fid = `client-workspace${useId().replace(/:/g, "")}`;
  const activeLeads = workspace?.activeLeads ?? defaultActiveLeads;

  return (
    // Keyed on the saved values, so a save shows them (React resets an uncontrolled form after its action).
    <form
      key={JSON.stringify([workspace?.assigned, workspace?.name, workspace?.activeLeads])}
      action={formAction}
      className="flex flex-col gap-4"
    >
      <label className="flex items-center gap-2.5 text-sm text-ink">
        <input type="checkbox" name="assigned" defaultChecked={workspace?.assigned ?? false} className={checkboxClass} />
        Has a sending workspace
      </label>
      <Field label="Workspace name" htmlFor={`${fid}-name`} hint="As it is named in ReachInbox. Optional.">
        <input id={`${fid}-name`} type="text" name="name" defaultValue={workspace?.name ?? ""} className={inputClass} />
      </Field>
      <Field label="Active leads allocated" htmlFor={`${fid}-leads`}>
        <input
          id={`${fid}-leads`}
          type="text"
          inputMode="numeric"
          name="activeLeads"
          required
          defaultValue={String(activeLeads)}
          className={inputClass}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={isPending} className={adminButtonClass({ size: "sm" })}>
          {isPending ? "Saving…" : "Save workspace"}
        </button>
        <FormMessage ok={state.ok} message={state.message} />
      </div>
    </form>
  );
}
