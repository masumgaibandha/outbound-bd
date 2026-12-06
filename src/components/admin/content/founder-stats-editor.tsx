"use client";

import { useState, useTransition, type FormEvent } from "react";

import { resetSiteContentAction, saveFounderStatsAction, type SiteContentActionResult } from "@/app/admin/content/actions";
import {
  FOUNDER_STATS_FIELDS,
  MAX_STAT_VALUE_LENGTH,
  type FounderStatsContent,
  type FounderStatsField,
  upworkJobSuccessLabel,
} from "@/lib/site-content/founder-stats";

interface FounderStatsEditorProps {
  initialValues: FounderStatsContent;
  defaults: FounderStatsContent;
  /** The version the next save must name: 0 when nothing is saved. */
  initialVersion: number;
  /** A saved document exists (valid or not), so Reset has something to delete. */
  initiallyEdited: boolean;
  /** Public pages that show these stats. */
  paths: readonly string[];
}

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

/**
 * Editor for the founder-stats block. Same shell as the blog post editor:
 * a sticky bar with Save, a status message, then the form. Every field is
 * controlled, so a rejected save keeps what was typed. Each save sends the
 * version it was based on; the server refuses it if another tab saved
 * first. Reset deletes the saved values (after a confirm) so the site goes
 * back to the defaults built into the code.
 */
export function FounderStatsEditor({ initialValues, defaults, initialVersion, initiallyEdited, paths }: FounderStatsEditorProps) {
  const [values, setValues] = useState(initialValues);
  const [version, setVersion] = useState(initialVersion);
  const [edited, setEdited] = useState(initiallyEdited);
  const [result, setResult] = useState<SiteContentActionResult<FounderStatsContent> | null>(null);
  const [isPending, startTransition] = useTransition();

  const fieldErrors = result && !result.ok ? (result.fieldErrors ?? {}) : {};

  function applyResult(next: SiteContentActionResult<FounderStatsContent>) {
    setResult(next);
    if (next.ok) {
      setValues(next.values);
      setVersion(next.version);
      setEdited(next.version > 0);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      applyResult(await saveFounderStatsAction(formData));
    });
  }

  function reset() {
    if (!window.confirm("Reset the founder stats to the built-in defaults? The saved values will be deleted.")) return;
    startTransition(async () => {
      applyResult((await resetSiteContentAction("founder-stats", version)) as SiteContentActionResult<FounderStatsContent>);
    });
  }

  function setField(name: FounderStatsField, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 mt-4 flex flex-wrap items-center gap-3 border-b border-gray-200 bg-gray-50/95 px-4 py-3 backdrop-blur">
        <button
          type="submit"
          form="founder-stats-form"
          disabled={isPending}
          className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={reset}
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

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <form id="founder-stats-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
          <input type="hidden" name="version" value={version} />
          {FOUNDER_STATS_FIELDS.map((field) => {
            const error = fieldErrors[field.name];
            return (
              <div key={field.name} className="flex flex-col gap-1">
                <label htmlFor={field.name} className="text-xs font-medium text-gray-600">
                  {field.label}
                </label>
                <input
                  id={field.name}
                  name={field.name}
                  required
                  maxLength={MAX_STAT_VALUE_LENGTH}
                  value={values[field.name]}
                  onChange={(event) => setField(field.name, event.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={`${field.name}-hint`}
                  className={`${inputClass} ${error ? "border-red-400" : ""}`}
                />
                <span id={`${field.name}-hint`} className={`text-xs ${error ? "text-red-700" : "text-gray-500"}`}>
                  {error ?? `${field.hint}. Default: ${defaults[field.name]}`}
                </span>
              </div>
            );
          })}
        </form>

        <aside className="space-y-4 text-sm">
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">Preview</h2>
            <p className="mt-2 text-gray-800">
              Top Rated on Upwork · {upworkJobSuccessLabel(values)} · {values.upworkJobs} jobs ·{" "}
              {values.yearsOfExperience} years in cold outreach
            </p>
            <p className="mt-1 text-xs text-gray-500">Home hero trust line, as typed (not yet saved).</p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4">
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
        </aside>
      </div>
    </div>
  );
}
