"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { ButtonLink } from "@/components/public/button";
import {
  FORM_CARD_CLASS,
  FormErrorBanner,
  FormField,
  Honeypot,
  PrivacyConsentField,
  RequiredNote,
  SelectInput,
  SubmitButton,
  fieldClass,
  selectFieldClass,
} from "@/components/public/form-fields";
import { CheckIcon } from "@/components/public/icons";
import {
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
} from "@/components/public/site-config";
import {
  BUDGET_RANGE_OPTIONS,
  OUTREACH_VOLUME_OPTIONS,
  SERVICE_INTEREST_OPTIONS,
  inquirySchema,
  type InquiryFieldErrors,
} from "@/lib/inquiry-schema";
import { focusFirstInvalidField } from "@/lib/focus-first-invalid-field";
import { readBrowserCookie } from "@/lib/tracking/browser-cookie";
import { fireAgencyLeadPixelEvent } from "@/lib/tracking/fire-lead-pixel-event";

type SubmitState = "idle" | "submitting" | "success" | "error";

type ContactFormProps = {
  initialService?: string;
  initialGoals?: string;
  /** Pricing plan picked via `?plan=`, shown as a note at the top of the card. */
  selectedPlanName?: string;
};

export function ContactForm({ initialService, initialGoals, selectedPlanName }: ContactFormProps) {
  const [fieldErrors, setFieldErrors] = useState<InquiryFieldErrors>({});
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [topLevelError, setTopLevelError] = useState<string | null>(null);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTopLevelError(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const raw = {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      company: String(formData.get("company") ?? ""),
      website: String(formData.get("website") ?? ""),
      service: String(formData.get("service") ?? ""),
      targetMarket: String(formData.get("targetMarket") ?? ""),
      monthlyOutreachVolume: String(formData.get("monthlyOutreachVolume") ?? ""),
      budgetRange: String(formData.get("budgetRange") ?? ""),
      goals: String(formData.get("goals") ?? ""),
      privacyConsent,
    };

    const parsed = inquirySchema.safeParse(raw);
    if (!parsed.success) {
      const errors: InquiryFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof InquiryFieldErrors;
        errors[key] ??= issue.message;
      }
      setFieldErrors(errors);
      focusFirstInvalidField(form, errors);
      return;
    }

    setFieldErrors({});
    setSubmitState("submitting");

    // Generated once, up front, and reused for both the server-side CAPI
    // call (only sent after persistence, from /api/inquiries) and the
    // browser fbq call below — the shared value is what lets Meta dedupe
    // the two into a single Lead event.
    const eventId = crypto.randomUUID();

    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          honeypot: String(formData.get("hp_confirm") ?? ""),
          startedAt: startedAtRef.current ?? Date.now(),
          eventId,
          eventSourceUrl: window.location.href,
          fbp: readBrowserCookie("_fbp"),
          fbc: readBrowserCookie("_fbc"),
        }),
      });

      if (response.ok) {
        // Only after the API confirms the inquiry was actually saved — never
        // fired for a client-side validation failure or a network error.
        fireAgencyLeadPixelEvent(eventId);
        setSubmitState("success");
        form.reset();
        requestAnimationFrame(() => successRef.current?.focus());
        return;
      }

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        fieldErrors?: InquiryFieldErrors;
      } | null;

      if (response.status === 400 && payload?.fieldErrors) {
        setFieldErrors(payload.fieldErrors);
        focusFirstInvalidField(form, payload.fieldErrors);
      }

      setTopLevelError(payload?.message ?? "Something went wrong. Please try again.");
      setSubmitState("error");
    } catch {
      setTopLevelError("Something went wrong sending your message. Please try again.");
      setSubmitState("error");
    }
  }

  if (submitState === "success") {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className={`${FORM_CARD_CLASS} flex flex-col items-center text-center outline-none md:py-16`}
      >
        <span aria-hidden="true" className="bg-action text-on-dark grid size-16 place-items-center rounded-full">
          <CheckIcon width={30} height={30} strokeWidth={2.4} />
        </span>
        <h2 className="font-heading text-ink mt-7 text-3xl tracking-tight text-balance">
          Thanks, I got your message
        </h2>
        <p className="text-ink-muted mt-3 max-w-sm text-lg leading-relaxed">I&apos;ll reply within one business day.</p>
        <ButtonLink href={STRATEGY_CALL_HREF} tone="action" size="lg" className="mt-9" {...STRATEGY_CALL_LINK_PROPS}>
          {STRATEGY_CALL_LABEL}
        </ButtonLink>
      </div>
    );
  }

  const describedBy = (key: keyof InquiryFieldErrors) => (fieldErrors[key] ? `${key}-error` : undefined);

  return (
    <form onSubmit={handleSubmit} noValidate className={FORM_CARD_CLASS}>
      <Honeypot />

      {selectedPlanName ? (
        <p className="border-action/25 bg-accent text-accent-ink mb-6 rounded-xl border px-4 py-3 text-sm">
          Selected plan: <span className="font-semibold">{selectedPlanName}</span>
        </p>
      ) : null}

      <RequiredNote />

      <div className="mt-6 grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
        <FormField id="name" label="Full name" required error={fieldErrors.name}>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={describedBy("name")}
            className={fieldClass}
          />
        </FormField>

        <FormField id="email" label="Work email" required error={fieldErrors.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={describedBy("email")}
            className={fieldClass}
          />
        </FormField>

        <FormField id="company" label="Company" required error={fieldErrors.company}>
          <input
            id="company"
            name="company"
            type="text"
            autoComplete="organization"
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.company)}
            aria-describedby={describedBy("company")}
            className={fieldClass}
          />
        </FormField>

        <FormField id="website" label="Company website" required error={fieldErrors.website}>
          <input
            id="website"
            name="website"
            type="text"
            autoComplete="url"
            placeholder="yourcompany.com"
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.website)}
            aria-describedby={describedBy("website")}
            className={fieldClass}
          />
        </FormField>

        <FormField id="service" label="Service" required error={fieldErrors.service}>
          <SelectInput>
            <select
              id="service"
              name="service"
              defaultValue={initialService ?? ""}
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.service)}
              aria-describedby={describedBy("service")}
              className={selectFieldClass}
            >
              <option value="" disabled>
                Select a service
              </option>
              {SERVICE_INTEREST_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </SelectInput>
        </FormField>

        <FormField id="budgetRange" label="Monthly budget" required error={fieldErrors.budgetRange}>
          <SelectInput>
            <select
              id="budgetRange"
              name="budgetRange"
              defaultValue=""
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.budgetRange)}
              aria-describedby={describedBy("budgetRange")}
              className={selectFieldClass}
            >
              <option value="" disabled>
                Select a budget range
              </option>
              {BUDGET_RANGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </SelectInput>
        </FormField>

        <FormField id="targetMarket" label="Target market" required error={fieldErrors.targetMarket}>
          <input
            id="targetMarket"
            name="targetMarket"
            type="text"
            placeholder="e.g. SaaS, US and UK"
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.targetMarket)}
            aria-describedby={describedBy("targetMarket")}
            className={fieldClass}
          />
        </FormField>

        <FormField
          id="monthlyOutreachVolume"
          label="Monthly outreach volume"
          required
          error={fieldErrors.monthlyOutreachVolume}
        >
          <SelectInput>
            <select
              id="monthlyOutreachVolume"
              name="monthlyOutreachVolume"
              defaultValue=""
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.monthlyOutreachVolume)}
              aria-describedby={describedBy("monthlyOutreachVolume")}
              className={selectFieldClass}
            >
              <option value="" disabled>
                Select a volume
              </option>
              {OUTREACH_VOLUME_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </SelectInput>
        </FormField>

        <FormField id="goals" label="Message" required error={fieldErrors.goals} className="sm:col-span-2">
          <textarea
            id="goals"
            name="goals"
            rows={5}
            defaultValue={initialGoals}
            placeholder="What are you selling, who to, and what would a good result look like?"
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.goals)}
            aria-describedby={describedBy("goals")}
            className={`${fieldClass} resize-y`}
          />
        </FormField>
      </div>

      <div className="mt-7">
        <PrivacyConsentField
          checked={privacyConsent}
          onChange={setPrivacyConsent}
          error={fieldErrors.privacyConsent}
        />
      </div>

      <FormErrorBanner message={topLevelError} />

      <SubmitButton submitting={submitState === "submitting"} label="Send message" />
    </form>
  );
}
