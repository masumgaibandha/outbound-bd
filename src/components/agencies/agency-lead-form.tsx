"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  LANDING_LEAD_FORM_VARIANTS,
  type LandingLeadFormVariantKey,
} from "@/components/agencies/landing-lead-form-variants";
import { captureAgencyAttributionOnLoad, getStoredAgencyAttribution } from "@/lib/agency-attribution";
import { storeAgencyLeadPrefill } from "@/lib/agency-lead-prefill";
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
import { BUDGET_RANGE_OPTIONS } from "@/lib/inquiry-schema";
import { focusFirstInvalidField } from "@/lib/focus-first-invalid-field";
import { readBrowserCookie } from "@/lib/tracking/browser-cookie";
import { fireAgencyLeadPixelEvent } from "@/lib/tracking/fire-lead-pixel-event";

type SubmitState = "idle" | "submitting" | "error";

type FieldErrors = Partial<Record<string, string>>;

/**
 * The lead form for every paid-traffic landing page. `variant` picks the
 * page-specific labels, options, endpoint and thank-you path (see
 * landing-lead-form-variants.ts); everything else is shared. Field styles
 * come from src/components/public/form-fields.tsx, shared with /contact.
 */
export function AgencyLeadForm({ variant = "agencies" }: { variant?: LandingLeadFormVariantKey }) {
  const config = LANDING_LEAD_FORM_VARIANTS[variant];
  const sizeField = config.sizeField;
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [topLevelError, setTopLevelError] = useState<string | null>(null);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    startedAtRef.current = Date.now();
    captureAgencyAttributionOnLoad();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTopLevelError(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const raw = {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      website: String(formData.get("website") ?? ""),
      [sizeField.name]: String(formData.get(sizeField.name) ?? ""),
      need: String(formData.get("need") ?? ""),
      budgetRange: String(formData.get("budgetRange") ?? ""),
      privacyConsent,
    };

    const parsed = config.schema.safeParse(raw);
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        errors[key] ??= issue.message;
      }
      setFieldErrors(errors);
      focusFirstInvalidField(form, errors);
      return;
    }

    setFieldErrors({});
    setSubmitState("submitting");

    // Same eventId shared by the browser fbq call and the server-side CAPI
    // call below, for Meta's own deduplication — same convention as
    // src/components/public/contact-form.tsx.
    const eventId = crypto.randomUUID();

    try {
      const response = await fetch(config.endpoint, {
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
          attribution: getStoredAgencyAttribution(),
        }),
      });

      if (response.ok) {
        // Only after the API confirms the lead was actually saved — never
        // fired for a client-side validation failure or a network error.
        fireAgencyLeadPixelEvent(eventId);
        // Passed via sessionStorage, never a URL — see
        // src/lib/agency-lead-prefill.ts's own doc comment for why.
        storeAgencyLeadPrefill({ name: parsed.data.name, email: parsed.data.email });
        router.push(config.thankYouPath);
        return;
      }

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        fieldErrors?: FieldErrors;
      } | null;

      if (response.status === 400 && payload?.fieldErrors) {
        setFieldErrors(payload.fieldErrors);
        focusFirstInvalidField(form, payload.fieldErrors);
      }

      setTopLevelError(
        payload?.message ?? "Something went wrong. Please try again.",
      );
      setSubmitState("error");
    } catch {
      setTopLevelError(
        "Something went wrong sending your details. Please try again.",
      );
      setSubmitState("error");
    }
  }

  const describedBy = (key: string) => (fieldErrors[key] ? `${key}-error` : undefined);

  return (
    <form id="lead-form" onSubmit={handleSubmit} noValidate className={`${FORM_CARD_CLASS} scroll-mt-24`}>
      <Honeypot />

      <RequiredNote />

      <div className="mt-6 grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
        <FormField id="name" label="Your name" required error={fieldErrors.name}>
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
            placeholder={config.emailPlaceholder}
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={describedBy("email")}
            className={fieldClass}
          />
        </FormField>

        <FormField id="website" label={config.websiteLabel} required error={fieldErrors.website} className="sm:col-span-2">
          <input
            id="website"
            name="website"
            type="text"
            autoComplete="url"
            placeholder={config.websitePlaceholder}
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.website)}
            aria-describedby={describedBy("website")}
            className={fieldClass}
          />
        </FormField>

        <FormField id={sizeField.name} label={sizeField.label} required error={fieldErrors[sizeField.name]}>
          <SelectInput>
            <select
              id={sizeField.name}
              name={sizeField.name}
              defaultValue=""
              aria-required="true"
              aria-invalid={Boolean(fieldErrors[sizeField.name])}
              aria-describedby={describedBy(sizeField.name)}
              className={selectFieldClass}
            >
              <option value="" disabled>
                Select a range
              </option>
              {sizeField.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </SelectInput>
        </FormField>

        <FormField id="need" label="What do you need" required error={fieldErrors.need}>
          <SelectInput>
            <select
              id="need"
              name="need"
              defaultValue=""
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.need)}
              aria-describedby={describedBy("need")}
              className={selectFieldClass}
            >
              <option value="" disabled>
                Select one
              </option>
              {config.needOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </SelectInput>
        </FormField>

        <FormField id="budgetRange" label="Monthly budget" required error={fieldErrors.budgetRange} className="sm:col-span-2">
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
      </div>

      <div className="mt-7">
        <PrivacyConsentField
          checked={privacyConsent}
          onChange={setPrivacyConsent}
          error={fieldErrors.privacyConsent}
        />
      </div>

      <FormErrorBanner message={topLevelError} />

      <SubmitButton submitting={submitState === "submitting"} label="Send my details" />
    </form>
  );
}
