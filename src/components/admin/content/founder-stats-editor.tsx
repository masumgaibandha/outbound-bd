"use client";

import { type FormEvent, useState } from "react";

import { saveFounderStatsAction } from "@/app/admin/(panel)/content/actions";
import {
  ContentEditorBar,
  ShownOnPaths,
  contentInputClass,
  useContentEditor,
} from "@/components/admin/content/content-editor";
import {
  FOUNDER_STATS_FIELDS,
  MAX_STAT_VALUE_LENGTH,
  MAX_URL_LENGTH,
  type FounderStatsContent,
  type FounderStatsField,
  combinedProjectsLabel,
  combinedProjectsTotal,
  fiverrSummaryLabel,
  upworkJobSuccessLabel,
  yearsOfExperience,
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

/** What the form holds while typing: text for every field, a boolean for the checkbox. */
type Draft = Record<FounderStatsField, string | boolean>;

function toDraft(values: FounderStatsContent): Draft {
  return Object.fromEntries(
    FOUNDER_STATS_FIELDS.map((field) => {
      const value = values[field.name];
      return [field.name, typeof value === "boolean" ? value : String(value)];
    }),
  ) as Draft;
}

/** A typed count, or null while it isn't a whole number yet. */
function draftCount(value: string | boolean): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/,/g, "");
  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

function defaultLabel(value: FounderStatsContent[FounderStatsField]): string {
  if (typeof value === "boolean") return value ? "on" : "off";
  return String(value);
}

const GROUPS = [...new Set(FOUNDER_STATS_FIELDS.map((field) => field.group))];

/**
 * Editor for the founder-stats block. Same shell as the blog post editor:
 * a sticky bar with Save, a status message, then the form. Each save sends
 * the version it was based on; the server refuses it if another tab saved
 * first. Reset deletes the saved values (after a confirm) so the site goes
 * back to the defaults built into the code.
 *
 * The combined project total and years of experience are never typed: the
 * preview calculates them live from the fields, exactly as the pages do.
 */
export function FounderStatsEditor({ initialValues, defaults, initialVersion, initiallyEdited, paths }: FounderStatsEditorProps) {
  const editor = useContentEditor({
    contentKey: "founder-stats",
    initialValues,
    initialVersion,
    initiallyEdited,
    resetConfirmMessage: "Reset the founder stats to the built-in defaults? The saved values will be deleted.",
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    editor.save(() => saveFounderStatsAction(formData));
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

      {/* Keyed on the saved version: a save or reset starts the form from the values the server returned. */}
      <FounderStatsForm
        key={`${editor.version}:${editor.edited}`}
        initial={editor.values}
        defaults={defaults}
        version={editor.version}
        fieldErrors={editor.fieldErrors}
        onSubmit={submit}
        paths={paths}
      />
    </div>
  );
}

function FounderStatsForm({
  initial,
  defaults,
  version,
  fieldErrors,
  onSubmit,
  paths,
}: {
  initial: FounderStatsContent;
  defaults: FounderStatsContent;
  version: number;
  fieldErrors: Record<string, string>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  paths: readonly string[];
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));

  function setField(name: FounderStatsField, value: string | boolean) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  const upworkJobs = draftCount(draft.upworkJobs);
  const fiverrCompletedOrders = draftCount(draft.fiverrCompletedOrders);
  const directProjects = draftCount(draft.directProjects);
  const counts =
    upworkJobs !== null && fiverrCompletedOrders !== null && directProjects !== null
      ? { upworkJobs, fiverrCompletedOrders, directProjects }
      : null;
  const experienceStart = typeof draft.experienceStart === "string" ? draft.experienceStart.trim() : "";
  const years = /^\d{4}-(0[1-9]|1[0-2])$/.test(experienceStart) ? yearsOfExperience(experienceStart) : null;
  const text = (name: FounderStatsField) => String(draft[name]).trim();

  return (
    <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <form id="founder-stats-form" onSubmit={onSubmit} className="min-w-0 space-y-8" noValidate>
        <input type="hidden" name="version" value={version} />
        {GROUPS.map((group) => (
          <fieldset key={group} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-sans text-sm font-semibold text-ink">{group}</legend>
            {FOUNDER_STATS_FIELDS.filter((field) => field.group === group).map((field) => {
              const error = fieldErrors[field.name];
              const hint = error ?? `${field.hint}. Default: ${defaultLabel(defaults[field.name])}`;
              const value = draft[field.name];

              if (field.kind === "checkbox") {
                return (
                  <div key={field.name} className="flex flex-col gap-1 sm:col-span-2">
                    <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                      <input
                        type="checkbox"
                        id={field.name}
                        name={field.name}
                        checked={value === true}
                        onChange={(event) => setField(field.name, event.target.checked)}
                        aria-describedby={`${field.name}-hint`}
                        className="size-4 accent-action"
                      />
                      {field.label}
                    </label>
                    {/* An unchecked box sends nothing; this hidden field makes "off" explicit. */}
                    {value === true ? null : <input type="hidden" name={field.name} value="false" />}
                    <span id={`${field.name}-hint`} className={`text-xs [overflow-wrap:anywhere] ${error ? "text-error" : "text-ink-muted"}`}>
                      {hint}
                    </span>
                  </div>
                );
              }

              return (
                <div key={field.name} className={`flex flex-col gap-1 ${field.kind === "url" ? "sm:col-span-2" : ""}`}>
                  <label htmlFor={field.name} className="text-xs font-semibold text-ink-muted">
                    {field.label}
                  </label>
                  <input
                    id={field.name}
                    name={field.name}
                    type={field.kind === "url" ? "url" : field.kind === "month" ? "month" : "text"}
                    inputMode={field.kind === "count" ? "numeric" : undefined}
                    required
                    maxLength={field.kind === "url" ? MAX_URL_LENGTH : MAX_STAT_VALUE_LENGTH * 2}
                    value={String(value)}
                    onChange={(event) => setField(field.name, event.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={`${field.name}-hint`}
                    className={`${contentInputClass} ${error ? "border-error" : ""}`}
                  />
                  <span id={`${field.name}-hint`} className={`text-xs [overflow-wrap:anywhere] ${error ? "text-error" : "text-ink-muted"}`}>
                    {hint}
                  </span>
                </div>
              );
            })}
          </fieldset>
        ))}
      </form>

      <aside className="space-y-4 text-sm">
        <div className="rounded-xl border border-hairline bg-surface p-5 shadow-[0_1px_2px_rgba(26,24,21,0.04)]">
          <h2 className="font-sans text-xs font-semibold tracking-wide text-ink-muted uppercase">Preview</h2>
          <dl className="mt-3 space-y-3">
            <div>
              <dt className="text-xs text-ink-muted">Projects completed (calculated)</dt>
              <dd className="font-heading text-2xl font-bold text-ink" data-testid="preview-combined">
                {counts ? combinedProjectsLabel(counts) : "Check the counts"}
              </dd>
              {counts ? (
                <dd className="text-xs text-ink-muted">
                  {counts.upworkJobs} + {counts.fiverrCompletedOrders} + {counts.directProjects} ={" "}
                  {combinedProjectsTotal(counts)}, rounded down to the nearest 10
                </dd>
              ) : null}
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Years of experience (calculated)</dt>
              <dd className="font-heading text-2xl font-bold text-ink" data-testid="preview-years">
                {years !== null ? `${years}+` : "Check the start month"}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-ink">
            {counts ? combinedProjectsLabel(counts) : "?"} projects completed
            {draft.upworkTopRated === true ? " · Top Rated on Upwork" : ""} ·{" "}
            {upworkJobSuccessLabel({ upworkJobSuccess: text("upworkJobSuccess") })} · Fiverr{" "}
            {fiverrSummaryLabel({ fiverrLevel: text("fiverrLevel"), fiverrRating: text("fiverrRating") })} ·{" "}
            {years !== null ? `${years}+` : "?"} years in cold outreach
          </p>
          <p className="mt-1 text-xs text-ink-muted">Home hero trust line, as typed (not yet saved).</p>
        </div>
        <ShownOnPaths paths={paths} />
      </aside>
    </div>
  );
}
