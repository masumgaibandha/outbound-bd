"use client";

import { useState, useTransition } from "react";

import { resetSiteContentAction, type SiteContentActionResult } from "@/app/admin/content/actions";
import type { SiteContentKey } from "@/lib/site-content/registry";

/*
 * Shared by every `/admin/content/<key>` editor: the state (values, the
 * version the next write must name, the last result) and the sticky bar
 * with Save, Reset to default and the status message, styled like the
 * blog post editor's bar. Every field an editor renders is controlled from
 * `values`, so a rejected save keeps what was typed.
 */

export const contentInputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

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
    <div className="sticky top-0 z-10 -mx-4 mt-4 flex flex-wrap items-center gap-3 border-b border-gray-200 bg-gray-50/95 px-4 py-3 backdrop-blur">
      <button
        type="submit"
        form={formId}
        disabled={isPending}
        className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {isPending ? "Saving..." : "Save"}
      </button>
      <button
        type="button"
        onClick={onReset}
        disabled={isPending || !edited}
        title={edited ? undefined : "Already showing the defaults"}
        className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        Reset to default
      </button>
      {result ? (
        <span role="status" className={`text-sm ${result.ok ? "text-green-700" : "text-red-700"}`}>
          {result.message}
        </span>
      ) : null}
      <span className="ml-auto text-xs text-gray-500">{edited ? `Saved version ${version}` : "Showing defaults"}</span>
    </div>
  );
}

/** "Shown on" box: the public pages a save refreshes, each opening in a new tab. */
export function ShownOnPaths({ paths }: { paths: readonly string[] }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">Shown on</h2>
      <ul className="mt-2 space-y-1">
        {paths.map((path) => (
          <li key={path}>
            <a href={path} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
              {path}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-gray-500">Saving refreshes each of these pages.</p>
    </div>
  );
}
