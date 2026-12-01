import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClass } from "@/components/public/button";
import { AlertTriangleIcon, ChevronDownIcon } from "@/components/public/icons";

/*
 * Shared field styles and pieces for every public lead form (/contact,
 * /agencies, /cold-email), so all three look and behave the same: labels
 * above inputs, larger inputs, a terracotta focus ring, and an error-red
 * border plus message under the field when invalid. Validation, endpoints
 * and submit logic stay in each form.
 */

export const fieldClass =
  "border-hairline bg-canvas text-ink placeholder:text-ink-muted/60 w-full rounded-xl border px-4 py-3.5 text-base transition-[border-color,box-shadow,background-color] duration-150 hover:border-ink/30 focus:bg-surface focus:border-action focus:ring-action/20 focus:ring-4 focus:outline-none aria-[invalid=true]:border-error aria-[invalid=true]:focus:border-error aria-[invalid=true]:focus:ring-error/15";

export const selectFieldClass = `${fieldClass} cursor-pointer appearance-none pr-11`;

/** White card with a soft shadow that holds a form or its success state. */
export const FORM_CARD_CLASS =
  "border-hairline bg-surface rounded-[1.5rem] border p-6 shadow-[0_24px_60px_-32px_rgb(26_24_21/0.28)] sm:p-8 md:p-10";

export function FormField({
  id,
  label,
  error,
  required = false,
  className = "",
  children,
}: {
  id: string;
  label: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      {/* The * sits outside the <label>, so the accessible name stays the
          plain label text; inputs carry aria-required instead. */}
      <div className="flex items-baseline gap-0.5">
        <label htmlFor={id} className="text-ink text-sm font-semibold">
          {label}
        </label>
        {required ? (
          <span aria-hidden="true" className="text-action text-sm font-semibold">
            *
          </span>
        ) : null}
      </div>
      <div className="mt-2">{children}</div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-error mt-2 flex items-start gap-1.5 text-sm font-medium">
          <AlertTriangleIcon width={14} height={14} aria-hidden="true" className="mt-[3px] shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Wraps a native <select> with the shared chevron. */
export function SelectInput({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <ChevronDownIcon
        width={18}
        height={18}
        aria-hidden="true"
        className="text-ink-muted pointer-events-none absolute top-1/2 right-4 -translate-y-1/2"
      />
    </div>
  );
}

/** "Fields marked * are required", shown once at the top of each form. */
export function RequiredNote() {
  return (
    <p className="text-ink-muted text-sm">
      Fields marked <span className="text-action font-semibold">*</span> are required.
    </p>
  );
}

/**
 * Honeypot: hidden from sighted and assistive-tech users, left for bots to
 * fill. Deliberately named/labeled with no contact-field word (no
 * phone/email/name/address/company/website): a prior name
 * ("agency_phone"/"company_phone", labeled "Phone number") got silently
 * autofilled by Chrome for real visitors with a saved phone number, since
 * Chrome ignores `autocomplete="off"` for contact-type fields; that caused
 * real leads to be dropped without any error (see the
 * "lead_submission_skipped" log this now also produces).
 * `autoComplete="new-password"` is the one value Chrome reliably respects
 * for "never autofill this," regardless of field name/label. Each form
 * sends its value as `honeypot` to its API route.
 */
export function Honeypot() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
    >
      <label htmlFor="hp_confirm">Leave this field empty</label>
      <input id="hp_confirm" name="hp_confirm" type="text" tabIndex={-1} aria-hidden="true" autoComplete="new-password" />
    </div>
  );
}

export function PrivacyConsentField({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <input
        id="privacyConsent"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-required="true"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "privacyConsent-error" : undefined}
        className="border-hairline accent-action focus-visible:outline-action aria-[invalid=true]:outline-error mt-0.5 size-5 shrink-0 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 aria-[invalid=true]:outline-2 aria-[invalid=true]:outline-offset-2"
      />
      <div>
        <label htmlFor="privacyConsent" className="text-ink-muted cursor-pointer text-sm leading-relaxed">
          I agree to the{" "}
          <Link
            href="/privacy-policy"
            className="text-ink decoration-action hover:text-action font-medium underline decoration-2 underline-offset-2 transition-colors"
          >
            Privacy Policy
          </Link>
          .
        </label>
        <span aria-hidden="true" className="text-action ml-0.5 text-sm font-semibold">
          *
        </span>
        {error ? (
          <p id="privacyConsent-error" role="alert" className="text-error mt-1 text-sm font-medium">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Form-level error (server or network), shown above the submit button. */
export function FormErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="border-error/25 bg-error/[0.06] text-ink mt-6 flex items-start gap-2.5 rounded-xl border p-4 text-sm"
    >
      <AlertTriangleIcon width={16} height={16} className="text-error mt-0.5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

/** Full-width terracotta submit button with a spinner while sending. */
export function SubmitButton({ submitting, label }: { submitting: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={submitting}
      aria-busy={submitting}
      className={buttonClass({
        tone: "action",
        size: "lg",
        fullWidth: true,
        className: "mt-8 disabled:cursor-not-allowed disabled:opacity-70",
      })}
    >
      {submitting ? (
        <>
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
          />
          Sending…
        </>
      ) : (
        label
      )}
    </button>
  );
}
