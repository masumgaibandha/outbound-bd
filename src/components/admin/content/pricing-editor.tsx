"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { savePricingAction } from "@/app/admin/(panel)/content/actions";
import {
  ContentEditorBar,
  ShownOnPaths,
  contentInputClass,
  useContentEditor,
} from "@/components/admin/content/content-editor";
import { dollarsStringToCents } from "@/lib/agency-admin/money";
import {
  MAX_FEATURE_LENGTH,
  MAX_NAME_LENGTH,
  MAX_TAGLINE_LENGTH,
  type PricingContent,
} from "@/lib/site-content/pricing";

interface PricingEditorProps {
  initialValues: PricingContent;
  initialVersion: number;
  initiallyEdited: boolean;
  paths: readonly string[];
}

/** Exact: cents are integers, so this never needs float maths beyond one division for display. */
function centsToDollars(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

function linesToList(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** What the inputs hold: prices as typed dollar strings, lists as one item per line. */
interface PricingDraft {
  plans: {
    id: string;
    name: string;
    monthlyPrice: string;
    contactForPrice: boolean;
    setupPrice: string;
    tagline: string;
    featuresIntro: string;
    features: string;
  }[];
  oneTimeOffers: { id: string; name: string; price: string; priceFrom: boolean }[];
  planNotes: string;
  terms: string;
}

function toDraft(content: PricingContent): PricingDraft {
  return {
    plans: content.plans.map((plan) => ({
      id: plan.id,
      name: plan.name,
      monthlyPrice: plan.monthlyPriceCents === null ? "" : centsToDollars(plan.monthlyPriceCents),
      contactForPrice: plan.monthlyPriceCents === null,
      setupPrice: centsToDollars(plan.setupPriceCents),
      tagline: plan.tagline,
      featuresIntro: plan.featuresIntro,
      features: plan.features.join("\n"),
    })),
    oneTimeOffers: content.oneTimeOffers.map((offer) => ({
      id: offer.id,
      name: offer.name,
      price: centsToDollars(offer.priceCents),
      priceFrom: offer.priceFrom,
    })),
    planNotes: content.planNotes.join("\n"),
    terms: content.terms.join("\n"),
  };
}

const MONEY_ERROR = "Enter a dollar amount such as 500 or 499.99";

/** Converts the draft to content (prices in cents). Money that doesn't parse is reported by field path, like server errors. */
function fromDraft(draft: PricingDraft): { content: PricingContent; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const cents = (raw: string, path: string): number => {
    const value = dollarsStringToCents(raw);
    if (value === null) errors[path] = MONEY_ERROR;
    return value ?? 0;
  };
  const content: PricingContent = {
    plans: draft.plans.map((plan, index) => ({
      id: plan.id,
      name: plan.name,
      monthlyPriceCents: plan.contactForPrice ? null : cents(plan.monthlyPrice, `plans.${index}.monthlyPriceCents`),
      setupPriceCents: cents(plan.setupPrice, `plans.${index}.setupPriceCents`),
      tagline: plan.tagline,
      featuresIntro: plan.featuresIntro,
      features: linesToList(plan.features),
    })),
    oneTimeOffers: draft.oneTimeOffers.map((offer, index) => ({
      id: offer.id,
      name: offer.name,
      priceCents: cents(offer.price, `oneTimeOffers.${index}.priceCents`),
      priceFrom: offer.priceFrom,
    })),
    planNotes: linesToList(draft.planNotes),
    terms: linesToList(draft.terms),
  };
  return { content, errors };
}

/** The first error at `path` or below it (e.g. "plans.0.features" covers "plans.0.features.3"). */
function errorAt(errors: Record<string, string>, path: string): string | undefined {
  const key = Object.keys(errors).find((candidate) => candidate === path || candidate.startsWith(`${path}.`));
  return key ? errors[key] : undefined;
}

/**
 * Editor for the pricing block. Plans and one-time services are fixed by
 * code (ids, which exist, their order); only their names, prices, setup
 * fees, taglines, features and the notes and terms are edited here. Prices
 * are typed in dollars and sent as integer cents. The comparison table on
 * /pricing is not edited here.
 */
export function PricingEditor({ initialValues, initialVersion, initiallyEdited, paths }: PricingEditorProps) {
  const editor = useContentEditor({
    contentKey: "pricing",
    initialValues,
    initialVersion,
    initiallyEdited,
    resetConfirmMessage: "Reset pricing to the built-in defaults? The saved names, prices and notes will be deleted.",
  });

  return (
    <div>
      <ContentEditorBar
        formId="pricing-form"
        isPending={editor.isPending}
        edited={editor.edited}
        version={editor.version}
        result={editor.result}
        onReset={editor.reset}
      />
      <div className="mt-6 grid gap-8 xl:grid-cols-[1fr_16rem]">
        {/* Remounts after every save or reset, so the inputs show the stored values. */}
        <PricingForm
          key={editor.version}
          values={editor.values}
          serverErrors={editor.fieldErrors}
          onSubmit={(content) => {
            const formData = new FormData();
            formData.set("version", String(editor.version));
            formData.set("content", JSON.stringify(content));
            editor.save(() => savePricingAction(formData));
          }}
        />
        <aside>
          <ShownOnPaths paths={paths} />
        </aside>
      </div>
    </div>
  );
}

function PricingForm({
  values,
  serverErrors,
  onSubmit,
}: {
  values: PricingContent;
  serverErrors: Record<string, string>;
  onSubmit: (content: PricingContent) => void;
}) {
  const [draft, setDraft] = useState(() => toDraft(values));
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const errors = { ...serverErrors, ...localErrors };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { content, errors: moneyErrors } = fromDraft(draft);
    setLocalErrors(moneyErrors);
    if (Object.keys(moneyErrors).length === 0) onSubmit(content);
  }

  function updatePlan(index: number, patch: Partial<PricingDraft["plans"][number]>) {
    setDraft((current) => ({
      ...current,
      plans: current.plans.map((plan, i) => (i === index ? { ...plan, ...patch } : plan)),
    }));
  }

  function updateOffer(index: number, patch: Partial<PricingDraft["oneTimeOffers"][number]>) {
    setDraft((current) => ({
      ...current,
      oneTimeOffers: current.oneTimeOffers.map((offer, i) => (i === index ? { ...offer, ...patch } : offer)),
    }));
  }

  const plansError = errors.plans;

  return (
    <form id="pricing-form" onSubmit={submit} noValidate className="space-y-10">
      {Object.keys(localErrors).length > 0 ? (
        <p role="alert" className="rounded-lg border border-error/25 bg-error/5 px-4 py-3 text-sm text-error">
          Fix the highlighted prices, then save again.
        </p>
      ) : null}

      <section aria-labelledby="plans-heading">
        <h2 id="plans-heading" className="font-sans text-sm font-semibold text-ink">
          Managed plans
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          The three plans, their order and their ids are fixed in code. Prices are in US dollars.
        </p>
        {plansError ? <p className="mt-2 text-sm text-error">{plansError}</p> : null}
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          {draft.plans.map((plan, index) => {
            const prefix = `plans.${index}`;
            return (
              <fieldset key={plan.id} className="rounded-xl border border-hairline bg-surface p-5 shadow-[0_1px_2px_rgba(26,24,21,0.04)]">
                <legend className="px-1 text-xs text-ink-muted">
                  Plan <code>{plan.id}</code>
                </legend>
                <div className="space-y-3">
                  <TextField
                    id={`${prefix}.name`}
                    label="Name"
                    value={plan.name}
                    maxLength={MAX_NAME_LENGTH}
                    error={errorAt(errors, `${prefix}.name`)}
                    onChange={(value) => updatePlan(index, { name: value })}
                  />
                  <TextField
                    id={`${prefix}.monthlyPriceCents`}
                    label="Monthly price ($)"
                    value={plan.monthlyPrice}
                    inputMode="decimal"
                    disabled={plan.contactForPrice}
                    error={plan.contactForPrice ? undefined : errorAt(errors, `${prefix}.monthlyPriceCents`)}
                    onChange={(value) => updatePlan(index, { monthlyPrice: value })}
                  >
                    <label className="mt-1 inline-flex items-center gap-2 text-xs text-ink-muted">
                      <input
                        type="checkbox"
                        checked={plan.contactForPrice}
                        onChange={(event) => updatePlan(index, { contactForPrice: event.target.checked })}
                      />
                      Contact for price (no monthly price shown)
                    </label>
                  </TextField>
                  <TextField
                    id={`${prefix}.setupPriceCents`}
                    label="Setup fee ($)"
                    value={plan.setupPrice}
                    inputMode="decimal"
                    error={errorAt(errors, `${prefix}.setupPriceCents`)}
                    onChange={(value) => updatePlan(index, { setupPrice: value })}
                  />
                  <TextField
                    id={`${prefix}.tagline`}
                    label="Tagline"
                    value={plan.tagline}
                    maxLength={MAX_TAGLINE_LENGTH}
                    error={errorAt(errors, `${prefix}.tagline`)}
                    onChange={(value) => updatePlan(index, { tagline: value })}
                  />
                  <TextField
                    id={`${prefix}.featuresIntro`}
                    label="Features intro (optional)"
                    hint='For example "Everything in Launch, plus:"'
                    value={plan.featuresIntro}
                    maxLength={MAX_TAGLINE_LENGTH}
                    error={errorAt(errors, `${prefix}.featuresIntro`)}
                    onChange={(value) => updatePlan(index, { featuresIntro: value })}
                  />
                  <TextAreaField
                    id={`${prefix}.features`}
                    label="Features"
                    hint={`One per line, in order. ${MAX_FEATURE_LENGTH} characters max each.`}
                    rows={8}
                    value={plan.features}
                    error={errorAt(errors, `${prefix}.features`)}
                    onChange={(value) => updatePlan(index, { features: value })}
                  />
                </div>
              </fieldset>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="offers-heading">
        <h2 id="offers-heading" className="font-sans text-sm font-semibold text-ink">
          One-time services
        </h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {draft.oneTimeOffers.map((offer, index) => {
            const prefix = `oneTimeOffers.${index}`;
            return (
              <fieldset key={offer.id} className="space-y-3 rounded-xl border border-hairline bg-surface p-5 shadow-[0_1px_2px_rgba(26,24,21,0.04)]">
                <legend className="px-1 text-xs text-ink-muted">
                  Service <code>{offer.id}</code>
                </legend>
                <TextField
                  id={`${prefix}.name`}
                  label="Name"
                  value={offer.name}
                  maxLength={MAX_NAME_LENGTH * 2}
                  error={errorAt(errors, `${prefix}.name`)}
                  onChange={(value) => updateOffer(index, { name: value })}
                />
                <TextField
                  id={`${prefix}.priceCents`}
                  label="Price ($)"
                  value={offer.price}
                  inputMode="decimal"
                  error={errorAt(errors, `${prefix}.priceCents`)}
                  onChange={(value) => updateOffer(index, { price: value })}
                >
                  <label className="mt-1 inline-flex items-center gap-2 text-xs text-ink-muted">
                    <input
                      type="checkbox"
                      checked={offer.priceFrom}
                      onChange={(event) => updateOffer(index, { priceFrom: event.target.checked })}
                    />
                    Show as a starting price (&ldquo;from $499&rdquo;)
                  </label>
                </TextField>
              </fieldset>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="notes-heading" className="grid gap-4 lg:grid-cols-2">
        <h2 id="notes-heading" className="sr-only">
          Notes and terms
        </h2>
        <TextAreaField
          id="planNotes"
          label="Notes under the plans"
          hint="One per line. Shown centered under the plan cards on /pricing."
          rows={5}
          value={draft.planNotes}
          error={errorAt(errors, "planNotes")}
          onChange={(value) => setDraft((current) => ({ ...current, planNotes: value }))}
        />
        <TextAreaField
          id="terms"
          label="Terms"
          hint="One per line. Shown in the Terms box on /pricing."
          rows={5}
          value={draft.terms}
          error={errorAt(errors, "terms")}
          onChange={(value) => setDraft((current) => ({ ...current, terms: value }))}
        />
      </section>
    </form>
  );
}

function TextField({
  id,
  label,
  hint,
  value,
  maxLength,
  inputMode,
  disabled,
  error,
  onChange,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  maxLength?: number;
  inputMode?: "decimal";
  disabled?: boolean;
  error?: string;
  onChange: (value: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-ink-muted">
        {label}
      </label>
      <input
        id={id}
        value={value}
        maxLength={maxLength}
        inputMode={inputMode}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        className={`${contentInputClass} ${error ? "border-error" : ""}`}
      />
      {children}
      {error ? (
        <span className="text-xs text-error">{error}</span>
      ) : hint ? (
        <span className="text-xs text-ink-muted">{hint}</span>
      ) : null}
    </div>
  );
}

function TextAreaField({
  id,
  label,
  hint,
  rows,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  rows: number;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-ink-muted">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        className={`${contentInputClass} ${error ? "border-error" : ""}`}
      />
      <span className={`text-xs ${error ? "text-error" : "text-ink-muted"}`}>{error ?? hint}</span>
    </div>
  );
}
