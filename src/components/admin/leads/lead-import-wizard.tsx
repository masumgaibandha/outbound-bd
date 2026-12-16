"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useId,
  useMemo,
  useState,
  useTransition,
  type ChangeEvent,
  type ReactNode,
} from "react";

import {
  commitImportAction,
  previewImportAction,
  type CommitImportResult,
} from "@/app/admin/(panel)/leads/import/actions";
import { Badge, type BadgeTone } from "@/components/admin/ui/badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/admin/ui/data-table";
import {
  Field,
  FormMessage,
  checkboxClass,
  selectClass,
} from "@/components/admin/ui/form";
import { cx } from "@/components/admin/ui/cx";
import { CheckIcon } from "@/components/admin/ui/icons";

const STEP_NAMES = ["Upload", "Map columns", "Review and import"] as const;

/**
 * Where the import is: three steps, done ones ticked, the current one in
 * ink. Plain text, not links: each step opens once the one before is done.
 */
function ImportProgress({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Import steps" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm sm:gap-x-2">
      {STEP_NAMES.map((name, index) => {
        const number = index + 1;
        const done = number < current;
        const active = number === current;
        return (
          <li key={name} aria-current={active ? "step" : undefined} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden="true" className={cx("h-px w-8 max-sm:hidden", done || active ? "bg-ink" : "bg-hairline")} /> : null}
            <span
              aria-hidden="true"
              className={cx(
                "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                active ? "bg-ink text-on-dark" : done ? "bg-ink text-on-dark" : "border border-hairline bg-surface text-ink-muted",
              )}
            >
              {done ? <CheckIcon className="size-3.5" strokeWidth={2.5} /> : number}
            </span>
            <span className={cx(active ? "font-semibold text-ink" : done ? "text-ink" : "text-ink-muted")}>
              {name}
              {done ? <span className="sr-only"> (done)</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** One step of the import: its number and title on a hairline rule, then its content. */
function ImportStep({
  number,
  title,
  description,
  children,
}: {
  number: number;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  const headingId = `import-step-${number}`;
  return (
    <section aria-labelledby={headingId} className="border-t border-hairline pt-6">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 font-heading text-2xl leading-none text-ink-muted tabular-nums">
          {number}
        </span>
        <div className="min-w-0">
          <h2 id={headingId} className="font-heading text-xl leading-tight text-ink">
            {title}
          </h2>
          {description ? <p className="mt-1 text-sm leading-relaxed text-ink-muted">{description}</p> : null}
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-6">{children}</div>
    </section>
  );
}
import { parseCsv } from "@/lib/agency-admin/csv-parse";
import {
  CHANNEL_LABELS,
  MANUAL_CHANNEL_VALUES,
} from "@/lib/agency-admin/labels";
import {
  IMPORT_FIELDS,
  IMPORT_FIELD_HINTS,
  IMPORT_FIELD_LABELS,
  IMPORT_OUTCOME_LABELS,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
  guessMapping,
  type ImportEmailDuplicateAction,
  type ImportField,
  type ImportPreview,
  type ImportPreviewRow,
  type ImportRequest,
  type ImportRow,
  type ImportRowOutcome,
} from "@/lib/agency-admin/lead-import";

/**
 * /admin/leads/import: pick a CSV, match its columns, check it (a dry run
 * that writes nothing), then import. The file is read in the browser and
 * only the mapped cells are sent; the server checks everything again.
 * Changing the mapping or an option clears the check, so what you import
 * is always what you last checked.
 */

// Cells are cut to the server's limits, so one overlong cell can't reject the whole file.
const CELL_LIMITS: Record<ImportField, number> = {
  email: 320,
  name: 200,
  firstName: 120,
  lastName: 120,
  company: 300,
  website: 500,
  stage: 60,
  note: 4000,
};
// Server Actions accept about 1 MB per request.
const MAX_REQUEST_BYTES = 900 * 1024;

const OUTCOME_TONES: Record<ImportRowOutcome, BadgeTone> = {
  new: "success",
  "fill-empty": "accent",
  "duplicate-email": "muted",
  "duplicate-domain": "muted",
  "duplicate-in-file": "muted",
  invalid: "error",
};

interface LoadedFile {
  name: string;
  headers: string[];
  rows: string[][];
}

type Mapping = Partial<Record<ImportField, number>>;

export function LeadImportWizard() {
  const router = useRouter();
  const idPrefix = `import${useId().replace(/:/g, "")}`;
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [channel, setChannel] = useState<string>("cold-email");
  const [onEmailDuplicate, setOnEmailDuplicate] =
    useState<ImportEmailDuplicateAction>("skip");
  const [skipDomainDuplicates, setSkipDomainDuplicates] = useState(true);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<Extract<
    CommitImportResult,
    { ok: true }
  > | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isChecking, startChecking] = useTransition();
  const [isImporting, startImporting] = useTransition();

  const resetCheck = () => {
    setPreview(null);
    setMessage(null);
  };

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    setFile(null);
    setFileError(null);
    setResult(null);
    resetCheck();
    if (!chosen) return;
    if (chosen.size > MAX_IMPORT_FILE_BYTES) {
      setFileError(
        "That file is over 1 MB. Split it into smaller files and import them one at a time.",
      );
      return;
    }
    const parsed = parseCsv(await chosen.text());
    const [headers, ...rows] = parsed;
    if (!headers || rows.length === 0) {
      setFileError(
        "No rows found. The first row must be the column names, with one lead per row below it.",
      );
      return;
    }
    if (rows.length > MAX_IMPORT_ROWS) {
      setFileError(
        `That file has ${rows.length.toLocaleString()} rows. Import at most ${MAX_IMPORT_ROWS.toLocaleString()} at a time.`,
      );
      return;
    }
    const cleanHeaders = headers.map(
      (header, i) => header.trim() || `Column ${i + 1}`,
    );
    setFile({ name: chosen.name, headers: cleanHeaders, rows });
    setMapping(guessMapping(cleanHeaders));
  }

  const mappedRows = useMemo<ImportRow[]>(() => {
    if (!file) return [];
    return file.rows.map((cells) => {
      const row: ImportRow = {};
      for (const field of IMPORT_FIELDS) {
        const index = mapping[field];
        if (index === undefined) continue;
        const value = cells[index]?.trim();
        if (value) row[field] = value.slice(0, CELL_LIMITS[field]);
      }
      return row;
    });
  }, [file, mapping]);

  const request: ImportRequest | null = file
    ? {
        fileName: file.name.slice(0, 200),
        channel,
        onEmailDuplicate,
        skipDomainDuplicates,
        rows: mappedRows,
      }
    : null;

  const emailMapped = mapping.email !== undefined;
  const requestTooLarge = request
    ? new Blob([JSON.stringify(request)]).size > MAX_REQUEST_BYTES
    : false;

  function runCheck() {
    if (!request) return;
    setMessage(null);
    startChecking(async () => {
      const response = await previewImportAction(request);
      if (response.ok) setPreview(response.preview);
      else setMessage(response.message);
    });
  }

  function runImport() {
    if (!request) return;
    setMessage(null);
    startImporting(async () => {
      const response = await commitImportAction(request);
      if (response.ok) {
        setResult(response);
        setPreview(null);
        setFile(null);
      } else {
        setMessage(response.message);
      }
      router.refresh();
    });
  }

  const toImport = preview
    ? preview.counts.new + preview.counts["fill-empty"]
    : 0;

  if (result) {
    return (
      <ImportStep number={3} title="Import finished">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink" role="status">
            Added <strong>{result.createdCount}</strong> new lead
            {result.createdCount === 1 ? "" : "s"}
            {result.filledCount > 0 ? (
              <>
                {" "}
                and updated <strong>{result.filledCount}</strong> existing
              </>
            ) : null}
            . You can undo it from Recent imports below.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/admin/leads?source=import"
              className={adminButtonClass()}
            >
              See imported leads
            </Link>
            <button
              type="button"
              onClick={() => setResult(null)}
              className={adminButtonClass({ variant: "secondary" })}
            >
              Import another file
            </button>
          </div>
        </div>
      </ImportStep>
    );
  }

  const previewColumns: DataTableColumn<ImportPreviewRow>[] = [
    {
      key: "row",
      header: "Row",
      cell: (row) => (
        <span className="text-ink-muted tabular-nums">{row.row}</span>
      ),
      className: "w-16",
    },
    {
      key: "lead",
      header: "Lead",
      primary: true,
      cell: (row) => (
        <span className="min-w-0">
          <span className="block font-semibold text-ink">
            {row.name || "No name"}
          </span>
          <span className="block text-xs break-all text-ink-muted">
            {row.email || "No email"}
          </span>
        </span>
      ),
    },
    {
      key: "outcome",
      header: "Result",
      cell: (row) => (
        <Badge tone={OUTCOME_TONES[row.outcome]}>
          {IMPORT_OUTCOME_LABELS[row.outcome]}
        </Badge>
      ),
    },
    {
      key: "reason",
      header: "Details",
      cell: (row) => (
        <span className="text-xs text-ink-muted">
          {row.reason}
          {row.existingLeadId ? (
            <>
              {row.reason ? " · " : null}
              <Link
                href={`/admin/leads/${row.existingLeadId}`}
                className="font-medium text-action hover:underline"
              >
                Open lead
              </Link>
            </>
          ) : null}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <ImportProgress current={preview ? 3 : file ? 2 : 1} />

      <ImportStep
        number={1}
        title="Upload a CSV file"
        description={`Up to ${MAX_IMPORT_ROWS.toLocaleString()} rows and 1 MB. The first row must be the column names. Save a spreadsheet as CSV first.`}
      >
        <div className="flex flex-col gap-3">
          <label htmlFor={`${idPrefix}-file`} className="sr-only">
            CSV file
          </label>
          <input
            id={`${idPrefix}-file`}
            type="file"
            accept=".csv,text/csv"
            onChange={onFileChange}
            className="block w-full text-sm text-ink-muted file:mr-3 file:rounded-lg file:border file:border-hairline file:bg-surface file:px-3.5 file:py-2 file:text-sm file:font-semibold file:text-ink hover:file:bg-canvas"
          />
          {fileError ? <FormMessage ok={false} message={fileError} /> : null}
          {file ? (
            <p className="text-sm text-ink-muted">
              <span className="font-semibold text-ink">{file.name}</span>:{" "}
              {file.rows.length.toLocaleString()} row
              {file.rows.length === 1 ? "" : "s"}, {file.headers.length}{" "}
              columns.
            </p>
          ) : null}
        </div>
      </ImportStep>

      {file ? (
        <ImportStep
          number={2}
          title="Map the columns"
          description="We guessed from the column names. Change any that are wrong."
        >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {IMPORT_FIELDS.map((field) => (
                <Field
                  key={field}
                  label={IMPORT_FIELD_LABELS[field]}
                  htmlFor={`${idPrefix}-${field}`}
                  hint={IMPORT_FIELD_HINTS[field]}
                >
                  <select
                    id={`${idPrefix}-${field}`}
                    value={mapping[field] ?? ""}
                    onChange={(event) => {
                      const value = event.target.value;
                      setMapping((current) => {
                        const next = { ...current };
                        if (value === "") delete next[field];
                        else next[field] = Number(value);
                        return next;
                      });
                      resetCheck();
                    }}
                    className={selectClass}
                  >
                    <option value="">Don&apos;t import</option>
                    {file.headers.map((header, index) => (
                      <option key={index} value={index}>
                        {header}
                        {file.rows[0]?.[index]
                          ? ` (e.g. ${file.rows[0][index].slice(0, 30)})`
                          : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>

            <div className="grid gap-6 border-t border-hairline pt-6 lg:grid-cols-3">
              <Field
                label="Channel"
                htmlFor={`${idPrefix}-channel`}
                hint="Where these leads came from. Applies to every row."
              >
                <select
                  id={`${idPrefix}-channel`}
                  value={channel}
                  onChange={(event) => {
                    setChannel(event.target.value);
                    resetCheck();
                  }}
                  className={selectClass}
                >
                  {MANUAL_CHANNEL_VALUES.map((value) => (
                    <option key={value} value={value}>
                      {CHANNEL_LABELS[value]}
                    </option>
                  ))}
                </select>
              </Field>

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Email already a lead
                </legend>
                {(
                  [
                    ["skip", "Skip the row"],
                    [
                      "fill-empty",
                      "Fill the lead's empty company and website, and add the note",
                    ],
                  ] as const
                ).map(([value, label]) => (
                  <label
                    key={value}
                    className="flex items-start gap-2 text-sm text-ink"
                  >
                    <input
                      type="radio"
                      name={`${idPrefix}-email-duplicate`}
                      value={value}
                      checked={onEmailDuplicate === value}
                      onChange={() => {
                        setOnEmailDuplicate(value);
                        resetCheck();
                      }}
                      className="mt-0.5 size-4 accent-action"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Same company
                </legend>
                <label className="flex items-start gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={skipDomainDuplicates}
                    onChange={(event) => {
                      setSkipDomainDuplicates(event.target.checked);
                      resetCheck();
                    }}
                    className={`mt-0.5 ${checkboxClass}`}
                  />
                  Skip people whose company (website or email domain) is already
                  a lead
                </label>
              </fieldset>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-hairline pt-6">
              <button
                type="button"
                onClick={runCheck}
                disabled={!emailMapped || isChecking || requestTooLarge}
                className={adminButtonClass({
                  variant: preview ? "secondary" : "primary",
                })}
              >
                {isChecking
                  ? "Checking…"
                  : preview
                    ? "Check again"
                    : "Check the file"}
              </button>
              <span className="text-xs text-ink-muted">
                {!emailMapped
                  ? "Match the Email column to continue."
                  : requestTooLarge
                    ? "This file is too large to send in one go. Split it in two, or leave the Note column out."
                    : "Nothing is saved until you import."}
              </span>
            </div>
            {message && !preview ? (
              <FormMessage ok={false} message={message} />
            ) : null}
        </ImportStep>
      ) : null}

      {preview ? (
        <ImportStep
          number={3}
          title="Review and import"
          description={
            preview.rows.length < preview.totalRows
              ? `Every row is counted. The list shows the first ${preview.rows.length}, skipped and adjusted rows first.`
              : "Skipped and adjusted rows are listed first."
          }
        >
            <ul className="flex flex-wrap gap-2" aria-label="Summary">
              {(Object.keys(IMPORT_OUTCOME_LABELS) as ImportRowOutcome[])
                .filter((outcome) => preview.counts[outcome] > 0)
                .map((outcome) => (
                  <li key={outcome}>
                    <Badge tone={OUTCOME_TONES[outcome]}>
                      {preview.counts[outcome].toLocaleString()} ·{" "}
                      {IMPORT_OUTCOME_LABELS[outcome]}
                    </Badge>
                  </li>
                ))}
            </ul>
            <div className="border-y border-hairline">
              <DataTable
                columns={previewColumns}
                rows={preview.rows}
                rowKey={(row) => String(row.row)}
                caption="What importing each row will do"
                minWidthClass="md:min-w-[640px]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={runImport}
                disabled={toImport === 0 || isImporting}
                className={adminButtonClass()}
              >
                {isImporting
                  ? "Importing…"
                  : toImport === 0
                    ? "Nothing to import"
                    : `Import ${toImport.toLocaleString()} lead${toImport === 1 ? "" : "s"}`}
              </button>
              {message ? <FormMessage ok={false} message={message} /> : null}
            </div>
        </ImportStep>
      ) : null}
    </div>
  );
}
