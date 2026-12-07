"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

import { TurnstileWidget, type TurnstileWidgetHandle } from "@/components/masterclass/TurnstileWidget";
import { buttonClass } from "@/components/public/button";
import { FormErrorBanner, FormField, fieldClass } from "@/components/public/form-fields";
import { ArrowDownIcon, CircleCheckIcon } from "@/components/public/icons";
import { REPORT_TURNSTILE_ACTION, reportRequestSchema } from "@/lib/tools/deliverability/report-request-schema";

type FieldName = "name" | "email";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/**
 * "Get the full PDF report": name, email, Turnstile, and a separate,
 * optional marketing box (unticked by default). The report is emailed and
 * offered as a download.
 */
export function DeliverabilityReportForm({ resultId, domain }: { resultId: string; domain: string }) {
  const turnstileRef = useRef<TurnstileWidgetHandle>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState<{ email: string; emailed: boolean; downloadUrl: string } | null>(null);

  if (!SITE_KEY) {
    return <p className="text-ink-muted text-sm">PDF reports aren&apos;t available right now. Your results above are complete.</p>;
  }

  if (sent) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <p className="text-ink flex items-start gap-2.5 text-sm leading-relaxed">
          <CircleCheckIcon width={18} height={18} aria-hidden="true" className="text-success mt-0.5 shrink-0" />
          {sent.emailed
            ? `Sent to ${sent.email}. It can take a minute to arrive.`
            : "We couldn't email it just now, but you can download it here."}
        </p>
        <a href={sent.downloadUrl} className={buttonClass({ tone: "ink", className: "self-start" })}>
          <ArrowDownIcon width={16} height={16} aria-hidden="true" />
          Download the PDF
        </a>
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = reportRequestSchema.safeParse({
      resultId,
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      marketingConsent,
    });
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "name" || key === "email") next[key] ??= issue.message;
        else setFormError(issue.message);
      }
      setErrors(next);
      return;
    }
    if (!turnstileToken) {
      setErrors({});
      setFormError("Please complete the security check.");
      return;
    }
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/tools/deliverability-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...parsed.data, turnstileToken }),
      });
      const json = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        emailed?: boolean;
        downloadUrl?: string;
        fieldErrors?: Partial<Record<FieldName, string>>;
      } | null;
      if (response.ok && json?.ok && json.downloadUrl) {
        setSent({ email: parsed.data.email, emailed: json.emailed === true, downloadUrl: json.downloadUrl });
        return;
      }
      if (json?.fieldErrors) setErrors(json.fieldErrors);
      setFormError(json?.message ?? "Something went wrong. Please try again shortly.");
    } catch {
      setFormError("Something went wrong. Please try again shortly.");
    } finally {
      setSubmitting(false);
      // Tokens are single use.
      setTurnstileToken(null);
      turnstileRef.current?.reset();
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5" aria-label={`Get the full PDF report for ${domain}`}>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="report-name" label="Name" error={errors.name} required>
          <input
            id="report-name"
            name="name"
            type="text"
            autoComplete="name"
            aria-required="true"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "report-name-error" : undefined}
            className={fieldClass}
          />
        </FormField>
        <FormField id="report-email" label="Email" error={errors.email} required>
          <input
            id="report-email"
            name="email"
            type="email"
            autoComplete="email"
            aria-required="true"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "report-email-error" : undefined}
            className={fieldClass}
          />
        </FormField>
      </div>

      <TurnstileWidget
        ref={turnstileRef}
        siteKey={SITE_KEY}
        action={REPORT_TURNSTILE_ACTION}
        onToken={setTurnstileToken}
        onExpire={() => setTurnstileToken(null)}
        onError={() => {
          setTurnstileToken(null);
          setFormError("The security check couldn't load. Refresh the page and try again.");
        }}
      />

      <label className="text-ink-muted flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="marketingConsent"
          checked={marketingConsent}
          onChange={(event) => setMarketingConsent(event.target.checked)}
          className="accent-action mt-0.5 size-5 shrink-0 cursor-pointer"
        />
        <span>Also send me occasional cold email tips from Outbound BD (optional, unsubscribe any time).</span>
      </label>

      <p className="text-ink-muted text-xs leading-relaxed">
        We&apos;ll email the report to you and keep your name and email so we can follow up about it. See our{" "}
        <Link href="/privacy-policy#free-tools" className="text-ink decoration-action underline decoration-2 underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>

      <FormErrorBanner message={formError} />

      <button
        type="submit"
        disabled={submitting}
        aria-busy={submitting}
        className={buttonClass({ tone: "action", size: "lg", className: "self-start disabled:opacity-70" })}
      >
        {submitting ? "Preparing your report…" : "Email me the PDF"}
      </button>
    </form>
  );
}
