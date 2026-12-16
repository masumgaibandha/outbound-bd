"use client";

import { useState, type FormEvent } from "react";

import { saveInfrastructureAction } from "@/app/admin/(panel)/content/actions";
import {
  ContentEditorBar,
  ShownOnPaths,
  contentInputClass,
  useContentEditor,
} from "@/components/admin/content/content-editor";
import { dollarsStringToCents } from "@/lib/agency-admin/money";
import {
  infrastructureExampleLine,
  type InfrastructureContent,
} from "@/lib/site-content/infrastructure";

interface InfrastructureEditorProps {
  initialValues: InfrastructureContent;
  initialVersion: number;
  initiallyEdited: boolean;
  paths: readonly string[];
}

type MoneyField = "inboxPriceCents" | "domainPricePerYearCents" | "workspacePriceCents" | "setupFeeCents";
type CountField = "inboxMinimum" | "workspaceActiveLeads" | "inboxesPerDomainMin" | "inboxesPerDomainMax" | CapacityField;
type CapacityField = "totalWorkspaces" | "reservedWorkspaces" | "activeLeadPool";

const MONEY_FIELDS: { name: MoneyField; label: string; hint: string }[] = [
  { name: "inboxPriceCents", label: "Inbox price ($ per inbox per month)", hint: "Google or Microsoft inboxes." },
  { name: "domainPricePerYearCents", label: "Domain price ($ per domain per year)", hint: "Clients can also bring their own." },
  { name: "workspacePriceCents", label: "Sending workspace ($ per month)", hint: "Add-on to any Outbound BD service." },
  { name: "setupFeeCents", label: "Inbox order setup fee ($ per order)", hint: "One-time, on the first invoice of every /cold-email-inboxes order." },
];

const COUNT_FIELDS: { name: CountField; label: string; hint: string }[] = [
  { name: "inboxMinimum", label: "Minimum inboxes", hint: "The fewest inboxes a client can order." },
  { name: "workspaceActiveLeads", label: "Active leads per workspace", hint: "Shown as \"up to N active leads\"." },
  { name: "inboxesPerDomainMin", label: "Fewest inboxes per domain", hint: "Inbox orders: sets the most domains an order can buy." },
  { name: "inboxesPerDomainMax", label: "Most inboxes per domain", hint: "Inbox orders: sets the fewest domains an order needs." },
];

const CAPACITY_FIELDS: { name: CapacityField; label: string; hint: string }[] = [
  { name: "totalWorkspaces", label: "Total workspaces", hint: "Every ReachInbox workspace Outbound BD has." },
  { name: "reservedWorkspaces", label: "Reserved for Outbound BD", hint: "Never offered to clients." },
  {
    name: "activeLeadPool",
    label: "Active lead pool",
    hint: "Shared by every client workspace. Full when less than one workspace's leads is left.",
  },
];

const ALL_COUNT_FIELDS = [...COUNT_FIELDS, ...CAPACITY_FIELDS];

/** Exact: cents are integers, so this never needs float maths beyond one division for display. */
function centsToDollars(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

type Draft = Record<MoneyField | CountField, string> & { addonPaused: boolean };

function toDraft(values: InfrastructureContent): Draft {
  return {
    inboxPriceCents: centsToDollars(values.inboxPriceCents),
    domainPricePerYearCents: centsToDollars(values.domainPricePerYearCents),
    workspacePriceCents: centsToDollars(values.workspacePriceCents),
    setupFeeCents: centsToDollars(values.setupFeeCents),
    inboxMinimum: String(values.inboxMinimum),
    workspaceActiveLeads: String(values.workspaceActiveLeads),
    inboxesPerDomainMin: String(values.inboxesPerDomainMin),
    inboxesPerDomainMax: String(values.inboxesPerDomainMax),
    totalWorkspaces: String(values.totalWorkspaces),
    reservedWorkspaces: String(values.reservedWorkspaces),
    activeLeadPool: String(values.activeLeadPool),
    addonPaused: values.addonPaused,
  };
}

/** A typed whole number ("5,000" allowed), or NaN so the server schema reports it. */
function parseCount(raw: string): number {
  const trimmed = raw.trim().replace(/,/g, "");
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

function fromDraft(draft: Draft): { content: InfrastructureContent | null; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const money = {} as Record<MoneyField, number>;
  for (const field of MONEY_FIELDS) {
    const cents = dollarsStringToCents(draft[field.name]);
    if (cents === null) errors[field.name] = "Enter a dollar amount such as 29 or 2.50";
    money[field.name] = cents ?? 0;
  }
  const counts = {} as Record<CountField, number>;
  for (const field of ALL_COUNT_FIELDS) {
    const value = parseCount(draft[field.name]);
    if (Number.isNaN(value)) errors[field.name] = "Enter a whole number";
    counts[field.name] = value;
  }
  if (Object.keys(errors).length > 0) return { content: null, errors };
  return { content: { ...money, ...counts, addonPaused: draft.addonPaused }, errors };
}

/**
 * Editor for the cold email infrastructure block: prices are typed in
 * dollars and sent as integer cents, counts as whole numbers. The section's
 * wording is fixed in code.
 */
export function InfrastructureEditor({ initialValues, initialVersion, initiallyEdited, paths }: InfrastructureEditorProps) {
  const editor = useContentEditor({
    contentKey: "infrastructure",
    initialValues,
    initialVersion,
    initiallyEdited,
    resetConfirmMessage: "Reset infrastructure pricing to the built-in defaults? The saved values will be deleted.",
  });

  return (
    <div>
      <ContentEditorBar
        formId="infrastructure-form"
        isPending={editor.isPending}
        edited={editor.edited}
        version={editor.version}
        result={editor.result}
        onReset={editor.reset}
      />
      <div className="mt-6 grid gap-8 xl:grid-cols-[1fr_16rem]">
        <InfrastructureForm
          key={`${editor.version}:${editor.edited}`}
          values={editor.values}
          serverErrors={editor.fieldErrors}
          onSubmit={(content) => {
            const formData = new FormData();
            formData.set("version", String(editor.version));
            formData.set("content", JSON.stringify(content));
            editor.save(() => saveInfrastructureAction(formData));
          }}
        />
        <aside>
          <ShownOnPaths paths={paths} />
        </aside>
      </div>
    </div>
  );
}

function InfrastructureForm({
  values,
  serverErrors,
  onSubmit,
}: {
  values: InfrastructureContent;
  serverErrors: Record<string, string>;
  onSubmit: (content: InfrastructureContent) => void;
}) {
  const [draft, setDraft] = useState(() => toDraft(values));
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const errors = { ...serverErrors, ...localErrors };
  const preview = fromDraft(draft).content;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { content, errors: draftErrors } = fromDraft(draft);
    setLocalErrors(draftErrors);
    if (content) onSubmit(content);
  }

  const fields = [
    ...MONEY_FIELDS.map((field) => ({ ...field, inputMode: "decimal" as const })),
    ...COUNT_FIELDS.map((field) => ({ ...field, inputMode: "numeric" as const })),
  ];
  const capacityFields = CAPACITY_FIELDS.map((field) => ({ ...field, inputMode: "numeric" as const }));

  function renderField(field: (typeof fields)[number]) {
    return (
      <div key={field.name} className="flex flex-col gap-1">
        <label htmlFor={field.name} className="text-xs font-semibold text-ink-muted">
          {field.label}
        </label>
        <input
          id={field.name}
          name={field.name}
          value={draft[field.name]}
          inputMode={field.inputMode}
          onChange={(event) => setDraft((current) => ({ ...current, [field.name]: event.target.value }))}
          aria-invalid={errors[field.name] ? true : undefined}
          className={`${contentInputClass} ${errors[field.name] ? "border-error" : ""}`}
        />
        {errors[field.name] ? (
          <span className="text-xs text-error">{errors[field.name]}</span>
        ) : (
          <span className="text-xs text-ink-muted">{field.hint}</span>
        )}
      </div>
    );
  }

  return (
    <form id="infrastructure-form" onSubmit={submit} noValidate className="space-y-6">
      {Object.keys(localErrors).length > 0 ? (
        <p role="alert" className="rounded-lg border border-error/25 bg-error/5 px-4 py-3 text-sm text-error">
          Fix the highlighted fields, then save again.
        </p>
      ) : null}

      <fieldset className="rounded-xl border border-hairline bg-surface p-5 shadow-[0_1px_2px_rgba(26,24,21,0.04)]">
        <legend className="px-1 text-xs text-ink-muted">Prices and limits</legend>
        <div className="grid gap-4 sm:grid-cols-2">{fields.map(renderField)}</div>
        <p className="mt-5 text-sm text-ink" data-testid="infrastructure-example">
          Example on the site: {preview ? infrastructureExampleLine(preview) : "fix the fields above to see it"}
        </p>
      </fieldset>

      <fieldset className="rounded-xl border border-hairline bg-surface p-5 shadow-[0_1px_2px_rgba(26,24,21,0.04)]">
        <legend className="px-1 text-xs text-ink-muted">Workspace capacity (admin only, never shown on the site)</legend>
        <div className="grid gap-4 sm:grid-cols-3">{capacityFields.map(renderField)}</div>
        <label className="mt-5 flex items-start gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            name="addonPaused"
            checked={draft.addonPaused}
            onChange={(event) => setDraft((current) => ({ ...current, addonPaused: event.target.checked }))}
            className="mt-0.5 size-4 accent-action"
          />
          <span>
            Pause the workspace add-on
            <span className="block text-xs text-ink-muted">
              The public pages show &ldquo;Currently full, join the waitlist&rdquo; whatever the counts. Inboxes and
              domains stay available.
            </span>
          </span>
        </label>
      </fieldset>
    </form>
  );
}
