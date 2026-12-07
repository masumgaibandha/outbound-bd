"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { ButtonLink, buttonClass } from "@/components/public/button";
import { DeliverabilityReportForm } from "@/components/public/deliverability-report-form";
import { FormErrorBanner, fieldClass } from "@/components/public/form-fields";
import { AlertTriangleIcon, ArrowUpRightIcon } from "@/components/public/icons";
import { EXTERNAL_LINK_PROPS, STRATEGY_CALL_HREF, STRATEGY_CALL_LINK_PROPS } from "@/components/public/site-config";
import {
  SCORING_SUMMARY,
  SECTION_WEIGHTS,
  isScored,
  scoreVerdict,
  sectionStatusLabel,
  type CheckStatus,
  type DeliverabilityResult,
  type SectionResult,
} from "@/lib/tools/deliverability/result";
import { DOMAIN_QUERY_PARAM, normalizeDomainInput } from "@/lib/tools/domain-input";

/** The CTA at the end of every result, as worded by the owner. Uses the shared booking link. */
export const AUDIT_CTA_LABEL = "Want this fixed? Book a free 15-minute audit";

const STATUS_CLASSES: Record<CheckStatus, string> = {
  pass: "bg-success/10 text-success ring-success/25",
  partial: "bg-accent text-accent-ink ring-accent-ink/15",
  fail: "bg-error/10 text-error ring-error/20",
  "timed-out": "bg-canvas-alt text-ink-muted ring-hairline",
  "not-checked": "bg-canvas-alt text-ink-muted ring-hairline",
};

function StatusBadge({ section }: { section: SectionResult }) {
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${STATUS_CLASSES[section.status]}`}>
      {sectionStatusLabel(section)}
    </span>
  );
}

function SectionCard({ section }: { section: SectionResult }) {
  return (
    <li className="border-hairline bg-surface rounded-2xl border p-5 md:p-6" data-testid={`section-${section.key}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-heading text-ink text-xl font-bold tracking-tight">{section.name}</h3>
        <div className="flex items-center gap-3">
          {isScored(section) && section.points !== undefined ? (
            <span className="text-ink-muted text-sm tabular-nums">
              {section.points} of {SECTION_WEIGHTS[section.key]} points
            </span>
          ) : null}
          <StatusBadge section={section} />
        </div>
      </div>
      <p className="text-ink mt-2 leading-relaxed">{section.summary}</p>
      {section.details.length > 0 ? (
        <ul className="mt-3 space-y-1">
          {section.details.map((detail) => (
            <li key={detail} className="text-ink-muted font-mono text-xs break-all">
              {detail}
            </li>
          ))}
        </ul>
      ) : null}
      {section.fix ? (
        <div className="border-action mt-4 border-l-2 pl-4">
          <p className="text-action text-xs font-semibold tracking-[0.14em] uppercase">How to fix it</p>
          <p className="text-ink mt-1 text-sm leading-relaxed">{section.fix}</p>
        </div>
      ) : null}
      {section.tip ? (
        <div className="border-hairline mt-4 border-l-2 pl-4">
          <p className="text-ink-muted text-xs font-semibold tracking-[0.14em] uppercase">Tip</p>
          <p className="text-ink mt-1 text-sm leading-relaxed">{section.tip}</p>
        </div>
      ) : null}
      {section.link ? (
        <a
          href={section.link.href}
          {...EXTERNAL_LINK_PROPS}
          className="text-action mt-3 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
        >
          {section.link.label}
          <ArrowUpRightIcon width={14} height={14} aria-hidden="true" />
        </a>
      ) : null}
    </li>
  );
}

function ScorePanel({ result, cached }: { result: DeliverabilityResult; cached: boolean }) {
  return (
    <div className="bg-ink text-on-dark dot-grid flex flex-col gap-6 rounded-2xl p-7 sm:flex-row sm:items-center md:p-9">
      <p className="flex items-baseline gap-1" data-testid="deliverability-score">
        <span className="font-heading stat-num text-7xl leading-none font-bold">{result.score ?? "N/A"}</span>
        {result.score !== null ? <span className="text-on-dark-muted text-xl">/100</span> : null}
      </p>
      <div>
        <h2 className="font-heading text-on-dark text-2xl font-bold tracking-tight">{scoreVerdict(result.score)}</h2>
        <p className="text-on-dark-muted mt-2 text-sm leading-relaxed">
          {result.domain} · {SCORING_SUMMARY}
          {cached ? " Checked in the last 10 minutes, so this is the saved result." : ""}
        </p>
      </div>
    </div>
  );
}

/**
 * The free checker: type a domain, get a score and a plain-English fix for
 * everything that isn't right. Basic results need no signup; the PDF report
 * asks for a name and email. Every result ends with the audit CTA.
 *
 * A `?domain=` query parameter fills the field and runs the check straight
 * away, validated by the same normalizeDomainInput() as typing it. It is read
 * in the browser after load, so the page itself stays static.
 */
export function DeliverabilityChecker() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [response, setResponse] = useState<{ resultId: string; result: DeliverabilityResult; cached: boolean } | null>(null);

  // Guards the ?domain= auto-run against React's double effect run in development.
  const autoRunRef = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runCheck(String(new FormData(event.currentTarget).get("domain") ?? ""));
  }

  async function runCheck(raw: string) {
    // Waits a tick so no state is set synchronously inside the mount effect.
    await Promise.resolve();
    const normalized = normalizeDomainInput(raw);
    if (!normalized.ok) {
      setInputError(normalized.message);
      inputRef.current?.focus();
      return;
    }
    setInputError(null);
    setFormError(null);
    setChecking(true);
    try {
      const res = await fetch("/api/tools/deliverability-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: normalized.domain }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        resultId?: string;
        result?: DeliverabilityResult;
        cached?: boolean;
      } | null;
      if (res.ok && json?.ok && json.resultId && json.result) {
        setResponse({ resultId: json.resultId, result: json.result, cached: json.cached === true });
        // Keeps the address in step with the result, so a reload or a shared link shows the same domain.
        const url = new URL(window.location.href);
        url.searchParams.set(DOMAIN_QUERY_PARAM, json.result.domain);
        window.history.replaceState(window.history.state, "", url);
        return;
      }
      if (res.status === 400 && json?.message) setInputError(json.message);
      else setFormError(json?.message ?? "Something went wrong. Please try again shortly.");
    } catch {
      setFormError("Something went wrong. Please try again shortly.");
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    if (autoRunRef.current) return;
    autoRunRef.current = true;
    const raw = new URLSearchParams(window.location.search).get(DOMAIN_QUERY_PARAM);
    if (raw === null || !raw.trim()) return;
    if (inputRef.current) inputRef.current.value = raw;
    void runCheck(raw);
  }, []);

  const result = response?.result;

  return (
    <div>
      <form onSubmit={submit} noValidate className="mx-auto flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <label htmlFor="domain" className="sr-only">
            Your domain
          </label>
          <input
            ref={inputRef}
            id="domain"
            name="domain"
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="yourcompany.com"
            aria-invalid={Boolean(inputError)}
            aria-describedby={inputError ? "domain-error" : "domain-hint"}
            className={fieldClass}
          />
          {inputError ? (
            <p id="domain-error" role="alert" className="text-error mt-2 flex items-start gap-1.5 text-sm font-medium">
              <AlertTriangleIcon width={14} height={14} aria-hidden="true" className="mt-[3px] shrink-0" />
              {inputError}
            </p>
          ) : (
            <p id="domain-hint" className="text-ink-muted mt-2 text-sm">
              The domain you send email from. Free, no signup, about 10 seconds.
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={checking}
          aria-busy={checking}
          className={buttonClass({ tone: "action", size: "lg", className: "shrink-0 disabled:opacity-70" })}
        >
          {checking ? (
            <>
              <span
                aria-hidden="true"
                className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
              />
              Checking DNS…
            </>
          ) : (
            "Check my domain"
          )}
        </button>
      </form>
      <div className="mx-auto max-w-2xl">
        <FormErrorBanner message={formError} />
      </div>

      {result && response ? (
        <section aria-label={`Results for ${result.domain}`} className="mt-12 flex flex-col gap-6" data-testid="deliverability-results">
          <ScorePanel result={result} cached={response.cached} />

          {!result.domainFound ? (
            <p role="alert" className="border-error/25 bg-error/[0.06] text-ink rounded-xl border p-4 text-sm">
              We couldn&apos;t find {result.domain} in DNS at all. Check the spelling, or whether the domain has expired.
            </p>
          ) : null}

          <ul className="flex flex-col gap-4">
            {result.sections.map((section) => (
              <SectionCard key={section.key} section={section} />
            ))}
          </ul>

          <div className="border-hairline bg-surface rounded-2xl border p-6 md:p-8">
            <h2 className="font-heading text-ink text-2xl font-bold tracking-tight">Get the full PDF report</h2>
            <p className="text-ink-muted mt-2 mb-6 text-sm leading-relaxed">
              We&apos;ll email you every check and every fix in one PDF you can forward to whoever manages your
              domain.
            </p>
            <DeliverabilityReportForm key={response.resultId} resultId={response.resultId} domain={result.domain} />
          </div>

          <div
            className="bg-action flex flex-col gap-5 rounded-2xl p-7 text-white md:flex-row md:items-center md:justify-between md:p-9"
            data-testid="audit-cta"
          >
            <div>
              <h2 className="font-heading text-2xl font-bold tracking-tight text-white">{AUDIT_CTA_LABEL}</h2>
              <p className="mt-2 text-sm text-white/85">
                We&apos;ll walk through your results with you and tell you exactly what to fix first.
              </p>
            </div>
            <ButtonLink href={STRATEGY_CALL_HREF} tone="ink" size="lg" className="shrink-0" {...STRATEGY_CALL_LINK_PROPS}>
              Book a free 15-minute audit
            </ButtonLink>
          </div>
        </section>
      ) : null}
    </div>
  );
}
