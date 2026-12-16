"use client";

import { useState, useTransition } from "react";

import { resetSiteContentAction, type SiteContentActionResult } from "@/app/admin/(panel)/content/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage, textareaClass } from "@/components/admin/ui/form";
import type { SiteContentKey } from "@/lib/site-content/registry";

/*
 * Shared by every `/admin/content/<key>` editor: the state (values, the
 * version the next write must name, the last result) and the sticky bar
 * with Save, Reset to default and the status message (the blog post
 * editor uses the same bar). Every field an editor renders is controlled from
 * `values`, so a rejected save keeps what was typed.
 */

/** The admin kit's control style without a fixed height, so it suits inputs, selects and textareas alike. */
export const contentInputClass = textareaClass;

export function useContentEditor<T>({
  contentKey,
  initialValues,
  initialVersion,
  initiallyEdited,
  resetConfirmMessage,
}: {
  contentKey: SiteContentKey;
  initialValues: T;
  /** The version the next save must name: 0 when nothing is saved. */
  initialVersion: number;
  /** A saved document exists (valid or not), so Reset has something to delete. */
  initiallyEdited: boolean;
  resetConfirmMessage: string;
}) {
  const [values, setValues] = useState(initialValues);
  const [version, setVersion] = useState(initialVersion);
  const [edited, setEdited] = useState(initiallyEdited);
  const [result, setResult] = useState<SiteContentActionResult<T> | null>(null);
  const [isPending, startTransition] = useTransition();

  const fieldErrors: Record<string, string> = result && !result.ok ? (result.fieldErrors ?? {}) : {};

  function applyResult(next: SiteContentActionResult<T>) {
    setResult(next);
    if (next.ok) {
      setValues(next.values);
      setVersion(next.version);
      setEdited(next.version > 0);
    }
  }

  /** Runs a save Server Action and applies its result. */
  function save(action: () => Promise<SiteContentActionResult<T>>) {
    startTransition(async () => {
      applyResult(await action());
    });
  }

  function reset() {
    if (!window.confirm(resetConfirmMessage)) return;
    startTransition(async () => {
      applyResult((await resetSiteContentAction(contentKey, version)) as SiteContentActionResult<T>);
    });
  }

  return { values, setValues, version, edited, result, isPending, fieldErrors, save, reset };
}

export function ContentEditorBar({
  formId,
  isPending,
  edited,
  version,
  result,
  onReset,
}: {
  formId: string;
  isPending: boolean;
  edited: boolean;
  version: number;
  result: { ok: boolean; message: string } | null;
  onReset: () => void;
}) {
  return (
    <div className="sticky top-16 z-10 mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-surface/95 px-4 py-3 shadow-[0_4px_16px_rgba(26,24,21,0.06)] backdrop-blur lg:top-4">
      <button type="submit" form={formId} disabled={isPending} className={adminButtonClass()}>
        {isPending ? "Saving…" : "Save"}
      </button>
      <button
        type="button"
        onClick={onReset}
        disabled={isPending || !edited}
        title={edited ? undefined : "Already showing the defaults"}
        className={adminButtonClass({ variant: "danger" })}
      >
        Reset to default
      </button>
      {result ? <FormMessage ok={result.ok} message={result.message} /> : null}
      <span className="ml-auto text-xs text-ink-muted">{edited ? `Saved version ${version}` : "Showing defaults"}</span>
    </div>
  );
}

/** "Shown on" box: the public pages a save refreshes, each opening in a new tab. */
export function ShownOnPaths({ paths }: { paths: readonly string[] }) {
  return (
    <div className="rounded-xl border border-hairline bg-surface px-5 py-4 text-sm shadow-[0_1px_2px_rgba(26,24,21,0.04)]">
      <h2 className="font-sans text-xs font-semibold tracking-wide text-ink-muted uppercase">Shown on</h2>
      <ul className="mt-2 space-y-1">
        {paths.map((path) => (
          <li key={path}>
            <a href={path} target="_blank" rel="noopener noreferrer" className="text-action hover:underline">
              {path}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-muted">Saving refreshes each of these pages.</p>
    </div>
  );
}
