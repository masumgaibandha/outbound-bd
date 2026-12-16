"use client";

import { useEffect, useId, useState, useTransition } from "react";

import { bulkChangeStageAction } from "@/app/admin/(panel)/leads/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage, selectClass } from "@/components/admin/ui/form";
import { DownloadIcon } from "@/components/admin/ui/icons";
import { selectionBoxes } from "@/components/admin/ui/select-all";
import { cx } from "@/components/admin/ui/cx";
import { STATUS_LABELS, STATUS_VALUES } from "@/lib/agency-admin/labels";
import type { InquiryStatus } from "@/lib/models/inquiry";

const FIELD = "ids";

/**
 * The Leads table's bulk actions, over the row checkboxes (`DataTable`'s
 * `selection`, tied to this form by its id): change the stage of every
 * selected lead, or download them as a CSV. Moving more than one lead asks
 * for a confirmation in place first. With nothing selected it shows the
 * result count instead. The server re-checks the session and every id.
 */
export function LeadBulkBar({ formId, totalCount }: { formId: string; totalCount: number }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [stage, setStage] = useState<InquiryStatus | "">("");
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string }>({ ok: true, message: "" });
  const [pending, startTransition] = useTransition();
  const stageId = `${formId}-stage${useId().replace(/:/g, "")}`;

  useEffect(() => {
    function sync() {
      setSelected(selectionBoxes(formId, FIELD).filter((box) => box.checked).map((box) => box.value));
    }
    document.addEventListener("change", sync);
    return () => document.removeEventListener("change", sync);
  }, [formId]);

  function clearSelection() {
    for (const box of selectionBoxes(formId, FIELD)) box.checked = false;
    setSelected([]);
    document.dispatchEvent(new Event("change"));
  }

  function run() {
    if (!stage) return;
    const ids = selected;
    startTransition(async () => {
      const outcome = await bulkChangeStageAction(ids, stage);
      setResult(outcome);
      setConfirming(false);
      if (outcome.ok) {
        clearSelection();
        setStage("");
      }
    });
  }

  function onChangeStage() {
    if (!stage || selected.length === 0) return;
    setResult({ ok: true, message: "" });
    if (selected.length > 1) setConfirming(true);
    else run();
  }

  const count = selected.length;
  const exportHref = `/admin/leads/export?${new URLSearchParams(selected.map((id) => ["ids", id])).toString()}`;
  const asking = confirming && count > 1;

  return (
    <form
      id={formId}
      onSubmit={(event) => {
        event.preventDefault();
        onChangeStage();
      }}
      aria-label="Bulk actions"
      className={cx(
        "flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-hairline px-4 py-3 sm:px-5",
        count > 0 && "bg-canvas-alt",
      )}
    >
      <p className="mr-auto text-sm text-ink-muted" aria-live="polite">
        {count > 0 ? (
          <>
            <span className="font-semibold text-ink">{count}</span> selected
          </>
        ) : (
          <>
            <span className="font-semibold text-ink">{totalCount}</span> {totalCount === 1 ? "lead" : "leads"} found.
          </>
        )}
      </p>

      {count > 0 && !asking ? (
        <>
          <label htmlFor={stageId} className="sr-only">
            New stage for the selected leads
          </label>
          <select
            id={stageId}
            value={stage}
            onChange={(event) => setStage(event.target.value as InquiryStatus | "")}
            className={cx(selectClass, "h-9 w-auto min-w-0")}
          >
            <option value="">Move to stage</option>
            {STATUS_VALUES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
          <button type="submit" disabled={!stage || pending} className={adminButtonClass({ size: "sm", className: "h-9" })}>
            {pending ? "Moving…" : "Change stage"}
          </button>
          <a href={exportHref} className={adminButtonClass({ variant: "secondary", size: "sm", className: "h-9" })}>
            <DownloadIcon className="size-4" />
            Export CSV
          </a>
          <button type="button" onClick={clearSelection} className={adminButtonClass({ variant: "ghost", size: "sm", className: "h-9" })}>
            Clear
          </button>
        </>
      ) : null}

      {asking && stage ? (
        <div role="alertdialog" aria-labelledby={`${stageId}-confirm`} className="flex flex-wrap items-center gap-2">
          <p id={`${stageId}-confirm`} className="text-sm font-medium text-ink">
            Move {count} leads to {STATUS_LABELS[stage]}?
          </p>
          <button
            type="button"
            autoFocus
            onClick={run}
            disabled={pending}
            className={adminButtonClass({ size: "sm", className: "h-9" })}
          >
            {pending ? "Moving…" : `Move ${count} leads`}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className={adminButtonClass({ variant: "ghost", size: "sm", className: "h-9" })}
          >
            Cancel
          </button>
        </div>
      ) : null}

      <FormMessage ok={result.ok} message={result.message} className="w-full" />
    </form>
  );
}
