"use client";

import { useState, useTransition } from "react";

import { resetSiteContentAction, type SiteContentActionResult } from "@/app/admin/(panel)/content/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage, SaveBar, textareaClass } from "@/components/admin/ui/form";
import type { SiteContentKey } from "@/lib/site-content/registry";

/*
 * Shared by every `/admin/content/<key>` editor: the state (values, the
 * version the next write must name, the last result) and the save bar
 * stuck to the bottom of the screen, under the form, with the status
 * message, Reset to default and Save (the blog post editor uses the same
 * `SaveBar`). Rendered after the form, so focus order follows the page.
 * Every field an editor renders is controlled from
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
    <SaveBar
      sticky="always"
      message={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {result ? <FormMessage ok={result.ok} message={result.message} /> : null}
          <span className="text-xs text-ink-muted">{edited ? `Saved version ${version}` : "Showing defaults"}</span>
        </div>
      }
    >
      <button
        type="button"
        onClick={onReset}
        disabled={isPending || !edited}
        title={edited ? undefined : "Already showing the defaults"}
        aria-label="Reset to default"
        className={adminButtonClass({ variant: "danger" })}
      >
        Reset<span className="max-sm:hidden"> to default</span>
      </button>
      <button type="submit" form={formId} disabled={isPending} className={adminButtonClass()}>
        {isPending ? "Saving…" : "Save"}
      </button>
    </SaveBar>
  );
}

/** "Shown on" box: the public pages a save refreshes, each opening in a new tab. */
export function ShownOnPaths({ paths }: { paths: readonly string[] }) {
  return (
    <div className="border-t border-hairline pt-4 text-sm">
      <h2 className="font-sans text-[0.7rem] font-semibold tracking-[0.18em] text-ink uppercase">Shown on</h2>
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
