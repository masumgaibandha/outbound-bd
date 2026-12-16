"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { FORM_CARD_CLASS, FormErrorBanner, FormField, Honeypot, PrivacyConsentField, RequiredNote, SubmitButton, fieldClass } from "@/components/public/form-fields";
import { CircleCheckIcon } from "@/components/public/icons";
import { focusFirstInvalidField } from "@/lib/focus-first-invalid-field";
import {
  MAX_INBOXES_PER_PROVIDER,
  domainRange,
  domainRatioMessage,
  mailboxOrderTotals,
  type DomainChoice,
  type MailboxOrderPrices,
} from "@/lib/mailbox-order/pricing";
import { mailboxOrderSchema, parseOwnDomains } from "@/lib/mailbox-order/schema";
import { formatPriceCents } from "@/lib/pricing-catalog";

/** Field ids double as error keys (see `focusFirstInvalidField`). "inboxes" is the total rule, shown under both inbox fields. */
type ErrorKey =
  | "googleInboxes"
  | "microsoftInboxes"
  | "inboxes"
  | "domainChoice"
  | "domainCount"
  | "ownDomains"
  | "preferredDomainNames"
  | "name"
  | "email"
  | "company"
  | "website"
  | "senderNames"
  | "notes"
  | "privacyConsent";

type Errors = Partial<Record<ErrorKey, string>>;

export const ORDER_REQUEST_NOTE =
  "This is an order request, not a payment. We'll review your order and email you an invoice through Payoneer or Wise. Nothing is charged until you pay it.";

/** "" and anything that isn't a whole number read as 0 for the live totals; the schema reports it on submit. */
function toCount(raw: string): number {
  const trimmed = raw.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : 0;
}

function SummaryRow({ label, value, strong = false }: { label: ReactNode; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? "text-ink font-semibold" : "text-ink-muted"}`}>
      <dt className="text-sm">{label}</dt>
      <dd className={`stat-num text-right ${strong ? "text-ink text-base" : "text-ink text-sm"}`}>{value}</dd>
    </div>
  );
}

/**
 * The /cold-email-inboxes order form: inboxes per provider, one domain
 * choice, contact details, and a live summary. Totals come from
 * `mailboxOrderTotals()` with the prices the page was built with; the
 * server prices the order again from the database before saving it.
 */
export function MailboxOrderForm({ prices }: { prices: MailboxOrderPrices }) {
  const [google, setGoogle] = useState(String(prices.inboxMinimum));
  const [microsoft, setMicrosoft] = useState("0");
  const [domainChoice, setDomainChoice] = useState<DomainChoice>("buy");
  // Null until they type their own count: until then it follows the suggestion.
  const [domainCountOverride, setDomainCountOverride] = useState<string | null>(null);
  const [ownDomains, setOwnDomains] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ reference: string; email: string } | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (done) successRef.current?.focus();
  }, [done]);

  const googleCount = toCount(google);
  const microsoftCount = toCount(microsoft);
  const totalInboxes = googleCount + microsoftCount;
  const range = domainRange(totalInboxes, prices);
  const domainCount = domainCountOverride ?? String(range.suggested);
  const ownDomainCount = parseOwnDomains(ownDomains).domains.length;
  const totals = mailboxOrderTotals(
    {
      googleInboxes: googleCount,
      microsoftInboxes: microsoftCount,
      domainChoice,
      domainCount: toCount(domainCount),
      ownDomainCount,
    },
    prices,
  );

  if (done) {
    return (
      <div ref={successRef} tabIndex={-1} role="status" className={`${FORM_CARD_CLASS} focus:outline-none`}>
        <div className="flex items-start gap-3">
          <CircleCheckIcon width={24} height={24} aria-hidden="true" className="text-success mt-0.5 shrink-0" />
          <div>
            <h3 className="font-heading text-ink text-2xl font-bold">Order request received</h3>
            <p className="text-ink-muted mt-3 leading-relaxed">
              Your reference is <span className="text-ink font-semibold">{done.reference}</span>. We&apos;ll review it
              and email an invoice to <span className="text-ink font-medium break-all">{done.email}</span>, usually
              within one business day.
            </p>
          </div>
        </div>
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const text = (key: string) => String(formData.get(key) ?? "");
    const payload = {
      googleInboxes: google.trim() === "" ? 0 : Number(google),
      microsoftInboxes: microsoft.trim() === "" ? 0 : Number(microsoft),
      domainChoice,
      domainCount: domainChoice === "buy" ? Number(domainCount || "0") : 0,
      ownDomains: domainChoice === "own" ? ownDomains : "",
      preferredDomainNames: domainChoice === "buy" ? text("preferredDomainNames") : "",
      name: text("name"),
      email: text("email"),
      company: text("company"),
      website: text("website"),
      senderNames: text("senderNames"),
      notes: text("notes"),
      privacyConsent,
    };

    const parsed = mailboxOrderSchema(prices).safeParse(payload);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as ErrorKey] ??= issue.message;
      setErrors(next);
      setFormError(null);
      focusFirstInvalidField(form, { ...next, googleInboxes: next.googleInboxes ?? next.inboxes });
      return;
    }

    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/mailbox-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          honeypot: text("hp_confirm"),
          startedAt: startedAtRef.current ?? Date.now(),
        }),
      });
      const json = (await response.json().catch(() => null)) as {
        ok?: boolean;
        reference?: string;
        message?: string;
        fieldErrors?: Errors;
      } | null;
      if (response.ok && json?.ok) {
        setDone({ reference: json.reference ?? "", email: payload.email.trim() });
        return;
      }
      if (json?.fieldErrors) {
        setErrors(json.fieldErrors);
        focusFirstInvalidField(form, json.fieldErrors);
      }
      setFormError(json?.message ?? "Something went wrong. Please try again shortly.");
    } catch {
      setFormError("Something went wrong. Please try again shortly.");
    } finally {
      setSubmitting(false);
    }
  }

  const inboxPrice = formatPriceCents(prices.inboxPriceCents);
  const inboxesHintIds = errors.inboxes ? "inboxes-error inboxes-hint" : "inboxes-hint";
  const describedBy = (key: ErrorKey, hintId?: string) =>
    [errors[key] ? `${key}-error` : null, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <form onSubmit={submit} noValidate className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]" aria-label="Inbox order">
      <Honeypot />

      <div className={`${FORM_CARD_CLASS} flex flex-col gap-10`}>
        <RequiredNote />

        <fieldset className="flex flex-col gap-5">
          <legend className="font-heading text-ink mb-5 text-xl font-bold">1. Inboxes</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id="googleInboxes" label="Google Workspace inboxes" error={errors.googleInboxes}>
              <input
                id="googleInboxes"
                name="googleInboxes"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_INBOXES_PER_PROVIDER}
                value={google}
                onChange={(event) => setGoogle(event.target.value)}
                aria-invalid={Boolean(errors.googleInboxes || errors.inboxes)}
                aria-describedby={describedBy("googleInboxes", inboxesHintIds)}
                className={fieldClass}
              />
            </FormField>
            <FormField id="microsoftInboxes" label="Microsoft 365 inboxes" error={errors.microsoftInboxes}>
              <input
                id="microsoftInboxes"
                name="microsoftInboxes"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_INBOXES_PER_PROVIDER}
                value={microsoft}
                onChange={(event) => setMicrosoft(event.target.value)}
                aria-invalid={Boolean(errors.microsoftInboxes || errors.inboxes)}
                aria-describedby={describedBy("microsoftInboxes", inboxesHintIds)}
                className={fieldClass}
              />
            </FormField>
          </div>
          <p id="inboxes-hint" className="text-ink-muted -mt-1 text-sm">
            Minimum {prices.inboxMinimum} inboxes in total. Mix Google and Microsoft however you like. {inboxPrice} per
            inbox per month.
          </p>
          {errors.inboxes ? (
            <p id="inboxes-error" role="alert" className="text-error text-sm font-medium">
              {errors.inboxes}
            </p>
          ) : null}
        </fieldset>

        <fieldset className="flex flex-col gap-5">
          <legend className="font-heading text-ink mb-5 text-xl font-bold">2. Domains</legend>
          <div role="radiogroup" aria-label="Domains" className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["buy", "Buy domains for me", `${formatPriceCents(prices.domainPricePerYearCents)} per domain per year`],
                ["own", "I'll use my own domains", "No charge for domains"],
              ] as const
            ).map(([value, label, hint]) => (
              <label
                key={value}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                  domainChoice === value ? "border-action bg-action/[0.04]" : "border-hairline hover:border-ink/30"
                }`}
              >
                <input
                  id={`domainChoice-${value}`}
                  type="radio"
                  name="domainChoice"
                  value={value}
                  checked={domainChoice === value}
                  onChange={() => setDomainChoice(value)}
                  className="accent-action mt-1 size-4 shrink-0"
                />
                <span>
                  <span className="text-ink block font-semibold">{label}</span>
                  <span className="text-ink-muted block text-sm">{hint}</span>
                </span>
              </label>
            ))}
          </div>

          {domainChoice === "buy" ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField id="domainCount" label="Number of domains" error={errors.domainCount}>
                <input
                  id="domainCount"
                  name="domainCount"
                  type="number"
                  inputMode="numeric"
                  min={range.min}
                  max={range.max}
                  value={domainCount}
                  onChange={(event) => setDomainCountOverride(event.target.value)}
                  aria-invalid={Boolean(errors.domainCount)}
                  aria-describedby={describedBy("domainCount", "domainCount-hint")}
                  className={fieldClass}
                />
                <p id="domainCount-hint" className="text-ink-muted mt-2 text-sm">
                  {totalInboxes <= 0
                    ? ""
                    : range.min === range.max
                      ? `For ${totalInboxes} inboxes we suggest ${range.suggested} ${range.suggested === 1 ? "domain" : "domains"}. `
                      : `For ${totalInboxes} inboxes we suggest ${range.suggested}, and you can pick ${range.min} to ${range.max}. `}
                  {domainRatioMessage(prices)}
                </p>
              </FormField>
              <FormField id="preferredDomainNames" label="Preferred domain names (optional)" error={errors.preferredDomainNames}>
                <textarea
                  id="preferredDomainNames"
                  name="preferredDomainNames"
                  rows={3}
                  placeholder="getacme.com, tryacme.com"
                  aria-invalid={Boolean(errors.preferredDomainNames)}
                  aria-describedby={describedBy("preferredDomainNames")}
                  className={fieldClass}
                />
              </FormField>
            </div>
          ) : (
            <FormField id="ownDomains" label="Your domain names, one per line" error={errors.ownDomains} required>
              <textarea
                id="ownDomains"
                name="ownDomains"
                rows={4}
                value={ownDomains}
                onChange={(event) => setOwnDomains(event.target.value)}
                placeholder={"getacme.com\ntryacme.com"}
                autoCapitalize="none"
                spellCheck={false}
                aria-required="true"
                aria-invalid={Boolean(errors.ownDomains)}
                aria-describedby={describedBy("ownDomains", "ownDomains-hint")}
                className={fieldClass}
              />
              <p id="ownDomains-hint" className="text-ink-muted mt-2 text-sm">
                {totalInboxes > 0
                  ? `For ${totalInboxes} inboxes, list at least ${range.min} ${range.min === 1 ? "domain" : "domains"}. `
                  : ""}
                {domainRatioMessage(prices)}
              </p>
            </FormField>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-5">
          <legend className="font-heading text-ink mb-5 text-xl font-bold">3. Your details</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            {(
              [
                ["name", "Name", "text", "name"],
                ["email", "Email", "email", "email"],
                ["company", "Company", "text", "organization"],
                ["website", "Website", "url", "url"],
              ] as const
            ).map(([id, label, type, autoComplete]) => (
              <FormField key={id} id={id} label={label} error={errors[id]} required>
                <input
                  id={id}
                  name={id}
                  type={type}
                  autoComplete={autoComplete}
                  aria-required="true"
                  aria-invalid={Boolean(errors[id])}
                  aria-describedby={describedBy(id)}
                  className={fieldClass}
                />
              </FormField>
            ))}
          </div>
          <FormField id="senderNames" label="Sender names (optional)" error={errors.senderNames}>
            <textarea
              id="senderNames"
              name="senderNames"
              rows={3}
              placeholder={"Jane Smith\nSam Lee"}
              aria-invalid={Boolean(errors.senderNames)}
              aria-describedby={describedBy("senderNames", "senderNames-hint")}
              className={fieldClass}
            />
            <p id="senderNames-hint" className="text-ink-muted mt-2 text-sm">
              Names to show on the inboxes, one per line, for example Jane Smith.
            </p>
          </FormField>
          <FormField id="notes" label="Notes (optional)" error={errors.notes}>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              aria-invalid={Boolean(errors.notes)}
              aria-describedby={describedBy("notes")}
              className={fieldClass}
            />
          </FormField>
          <PrivacyConsentField checked={privacyConsent} onChange={setPrivacyConsent} error={errors.privacyConsent} />
        </fieldset>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start" aria-labelledby="order-summary-heading">
        <div className={FORM_CARD_CLASS}>
          <h3 id="order-summary-heading" className="font-heading text-ink text-xl font-bold">
            Your order
          </h3>
          <dl className="mt-5 flex flex-col gap-2.5" aria-live="polite" data-testid="order-summary">
            <SummaryRow label={`Google Workspace inboxes: ${googleCount} × ${inboxPrice}`} value={formatPriceCents(googleCount * prices.inboxPriceCents)} />
            <SummaryRow label={`Microsoft 365 inboxes: ${microsoftCount} × ${inboxPrice}`} value={formatPriceCents(microsoftCount * prices.inboxPriceCents)} />
            <div className="border-hairline my-1 border-t" />
            <SummaryRow label="Monthly total" value={`${formatPriceCents(totals.monthlyCents)}/month`} strong />
            <SummaryRow
              label={
                domainChoice === "buy"
                  ? `Domains: ${totals.boughtDomains} × ${formatPriceCents(prices.domainPricePerYearCents)}`
                  : "Domains: your own"
              }
              value={domainChoice === "buy" ? `${formatPriceCents(totals.domainsPerYearCents)}/year` : "No charge"}
            />
            <SummaryRow label="Setup fee (one-time)" value={formatPriceCents(totals.setupFeeCents)} />
            <div className="border-hairline my-1 border-t" />
            <SummaryRow label="First invoice total" value={formatPriceCents(totals.firstInvoiceCents)} strong />
          </dl>
          <p className="text-ink-muted mt-3 text-xs leading-relaxed">
            First invoice: first month + {domainChoice === "buy" ? "one year of domains + " : ""}setup fee.
          </p>
          <p className="border-hairline bg-canvas text-ink mt-5 rounded-xl border p-4 text-sm leading-relaxed" data-testid="order-request-note">
            {ORDER_REQUEST_NOTE}
          </p>
          <FormErrorBanner message={formError} />
          <SubmitButton submitting={submitting} label="Send order request" />
        </div>
      </aside>
    </form>
  );
}
