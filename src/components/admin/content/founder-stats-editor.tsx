"use client";

import type { FormEvent } from "react";

import { saveFounderStatsAction } from "@/app/admin/content/actions";
import {
  ContentEditorBar,
  ShownOnPaths,
  contentInputClass,
  useContentEditor,
} from "@/components/admin/content/content-editor";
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

/**
 * Editor for the founder-stats block. Same shell as the blog post editor:
 * a sticky bar with Save, a status message, then the form. Each save sends
 * the version it was based on; the server refuses it if another tab saved
 * first. Reset deletes the saved values (after a confirm) so the site goes
 * back to the defaults built into the code.
 */
export function FounderStatsEditor({ initialValues, defaults, initialVersion, initiallyEdited, paths }: FounderStatsEditorProps) {
  const editor = useContentEditor({
    contentKey: "founder-stats",
    initialValues,
    initialVersion,
    initiallyEdited,
    resetConfirmMessage: "Reset the founder stats to the built-in defaults? The saved values will be deleted.",
  });
  const { values, setValues, fieldErrors } = editor;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    editor.save(() => saveFounderStatsAction(formData));
  }

  function setField(name: FounderStatsField, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  return (
    <div>
      <ContentEditorBar
        formId="founder-stats-form"
        isPending={editor.isPending}
        edited={editor.edited}
        version={editor.version}
        result={editor.result}
        onReset={editor.reset}
      />

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <form id="founder-stats-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <input type="hidden" name="version" value={editor.version} />
          {FOUNDER_STATS_FIELDS.map((field) => {
            const error = fieldErrors[field.name];
            return (
              <div key={field.name} className="flex flex-col gap-1">
                <label htmlFor={field.name} className="text-xs font-semibold text-ink-muted">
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
                  className={`${contentInputClass} ${error ? "border-error" : ""}`}
                />
                <span id={`${field.name}-hint`} className={`text-xs ${error ? "text-error" : "text-ink-muted"}`}>
                  {error ?? `${field.hint}. Default: ${defaults[field.name]}`}
                </span>
              </div>
            );
          })}
        </form>

        <aside className="space-y-4 text-sm">
          <div className="rounded-xl border border-hairline bg-surface p-5 shadow-[0_1px_2px_rgba(26,24,21,0.04)]">
            <h2 className="font-sans text-xs font-semibold tracking-wide text-ink-muted uppercase">Preview</h2>
            <p className="mt-2 text-ink">
              Top Rated on Upwork · {upworkJobSuccessLabel(values)} · {values.upworkJobs} jobs ·{" "}
              {values.yearsOfExperience} years in cold outreach
            </p>
            <p className="mt-1 text-xs text-ink-muted">Home hero trust line, as typed (not yet saved).</p>
          </div>
          <ShownOnPaths paths={paths} />
        </aside>
      </div>
    </div>
  );
}
