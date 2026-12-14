"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { buttonClass } from "@/components/public/button";
import { FormErrorBanner, FormField, Honeypot, fieldClass } from "@/components/public/form-fields";
import { CircleCheckIcon, XIcon } from "@/components/public/icons";
import { STRATEGY_CALL_HREF, STRATEGY_CALL_LINK_PROPS } from "@/components/public/site-config";
import { CHECKER_POPUP_STORAGE_KEY, checkerReviewSchema } from "@/lib/tools/checker-review-schema";
import { DOMAIN_QUERY_PARAM, normalizeDomainInput } from "@/lib/tools/domain-input";

/** How long a visitor is on the page before the popup opens. */
export const CHECKER_POPUP_DELAY_MS = 30_000;
/** When the timer fires while they are typing, try again this much later. */
const TYPING_RETRY_MS = 10_000;

type StoredState = "shown" | "closed" | "submitted";

/** `null` when nothing is stored, `undefined` when storage can't be read (private mode, blocked). */
function readStoredState(): string | null | undefined {
  try {
    return window.localStorage.getItem(CHECKER_POPUP_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

function writeStoredState(value: StoredState) {
  try {
    window.localStorage.setItem(CHECKER_POPUP_STORAGE_KEY, value);
  } catch {
    // Storage blocked: the popup still won't reopen during this page view.
  }
}

/** The domain from ?domain=, which the checker sets after every check. */
function checkedDomain(): string {
  try {
    const raw = new URL(window.location.href).searchParams.get(DOMAIN_QUERY_PARAM);
    const normalized = normalizeDomainInput(raw ?? "");
    return normalized.ok ? normalized.domain : "";
  } catch {
    return "";
  }
}

function isTyping(): boolean {
  const active = document.activeElement;
  return active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement;
}

/**
 * The deliverability checker page's "free review" popup. Opens at most once
 * per visitor: after 30 seconds on the page, or on desktop when the mouse
 * leaves through the top of the window (exit intent). Touch devices get the
 * timer only. Once it has opened, been closed or been submitted, a flag in
 * localStorage keeps it from ever opening again. Nothing renders until it
 * opens, so it never blocks the page on load.
 */
export function CheckerReviewPopup() {
  const [open, setOpen] = useState(false);
  const [prefillDomain, setPrefillDomain] = useState("");

  useEffect(() => {
    if (readStoredState()) return;

    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function show() {
      if (done) return;
      done = true;
      cleanup();
      writeStoredState("shown");
      setPrefillDomain(checkedDomain());
      setOpen(true);
    }

    function onTimer() {
      // Don't pull focus away from someone typing a domain or a form.
      if (isTyping()) {
        timer = setTimeout(onTimer, TYPING_RETRY_MS);
        return;
      }
      show();
    }

    function onMouseOut(event: MouseEvent) {
      if (event.relatedTarget === null && event.clientY <= 0) show();
    }

    const desktop = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;

    function cleanup() {
      if (timer) clearTimeout(timer);
      document.removeEventListener("mouseout", onMouseOut);
    }

    timer = setTimeout(onTimer, CHECKER_POPUP_DELAY_MS);
    if (desktop) document.addEventListener("mouseout", onMouseOut);
    return cleanup;
  }, []);

  if (!open) return null;
  return <CheckerReviewDialog initialDomain={prefillDomain} onClose={() => setOpen(false)} />;
}

type FieldName = "email" | "domain";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])';

function CheckerReviewDialog({ initialDomain, onClose }: { initialDomain: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const startedAtRef = useRef(0);
  const submittedRef = useRef(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentFor, setSentFor] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    startedAtRef.current = Date.now();
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLInputElement>("#checker-review-email")?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        dialog?.close();
        return;
      }
      // Keep Tab inside the dialog: Chromium's native trap can let focus
      // escape to <body> past the last control.
      if (event.key === "Tab" && dialog) {
        const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (focusable.length === 0) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    dialog.addEventListener("keydown", onKeyDown);

    return () => {
      dialog.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      try {
        previouslyFocused?.focus();
      } catch {
        // Restoring focus is best-effort.
      }
    };
  }, []);

  function handleClose() {
    if (!submittedRef.current) writeStoredState("closed");
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = checkerReviewSchema.safeParse({
      email: String(formData.get("email") ?? ""),
      domain: String(formData.get("domain") ?? ""),
    });
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" || key === "domain") next[key] ??= issue.message;
      }
      setErrors(next);
      setFormError(null);
      dialogRef.current?.querySelector<HTMLInputElement>(`#checker-review-${next.email ? "email" : "domain"}`)?.focus();
      return;
    }

    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/tools/checker-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          honeypot: String(formData.get("hp_confirm") ?? ""),
          startedAt: startedAtRef.current,
        }),
      });
      const json = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        fieldErrors?: Partial<Record<FieldName, string>>;
      } | null;
      if (response.ok && json?.ok) {
        submittedRef.current = true;
        writeStoredState("submitted");
        setSentFor(parsed.data.domain);
        // The form (and the focused submit button) is replaced by the thank-you message.
        closeButtonRef.current?.focus();
        return;
      }
      if (json?.fieldErrors) setErrors(json.fieldErrors);
      setFormError(json?.message ?? "Something went wrong. Please try again shortly.");
    } catch {
      setFormError("Something went wrong. Please try again shortly.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="checker-review-title"
      aria-describedby="checker-review-desc"
      className="border-hairline bg-surface text-ink fixed inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md overflow-y-auto rounded-[1.5rem] border p-0 shadow-[0_24px_60px_-24px_rgb(26_24_21/0.45)] backdrop:bg-ink/40"
      onClose={handleClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className="relative p-6 sm:p-8">
        <button
          ref={closeButtonRef}
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close"
          className="border-hairline text-ink-muted hover:border-action hover:text-action focus-visible:outline-action absolute top-4 right-4 inline-flex size-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <XIcon width={16} height={16} aria-hidden="true" />
        </button>

        <h2 id="checker-review-title" className="font-heading text-ink pr-10 text-2xl leading-snug font-bold text-balance">
          Want a second pair of eyes on your setup?
        </h2>
        <p id="checker-review-desc" className="text-ink-muted mt-3 leading-relaxed">
          Send me your domain. I&apos;ll review it and email you what to fix. Free.
        </p>

        {sentFor ? (
          <div role="status" className="mt-6 flex items-start gap-2.5">
            <CircleCheckIcon width={20} height={20} aria-hidden="true" className="text-success mt-0.5 shrink-0" />
            <p className="text-ink leading-relaxed">
              Thanks. I&apos;ll review <span className="font-semibold break-all">{sentFor}</span> and email you what to
              fix.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="relative mt-6 flex flex-col gap-4">
            <Honeypot />
            <FormField id="checker-review-email" label="Email" error={errors.email} required>
              <input
                id="checker-review-email"
                name="email"
                type="email"
                autoComplete="email"
                aria-required="true"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "checker-review-email-error" : undefined}
                className={fieldClass}
              />
            </FormField>
            <FormField id="checker-review-domain" label="Domain" error={errors.domain} required>
              <input
                id="checker-review-domain"
                name="domain"
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="yourcompany.com"
                defaultValue={initialDomain}
                aria-required="true"
                aria-invalid={Boolean(errors.domain)}
                aria-describedby={errors.domain ? "checker-review-domain-error" : undefined}
                className={fieldClass}
              />
            </FormField>

            <FormErrorBanner message={formError} />

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className={buttonClass({ tone: "action", size: "lg", fullWidth: true, className: "mt-2 disabled:opacity-70" })}
            >
              {submitting ? "Sending…" : "Get my free review"}
            </button>

            {/* Same small text style as the PDF report form's privacy line. */}
            <p className="text-ink-muted text-xs leading-relaxed">
              By submitting, you agree to our{" "}
              <Link
                href="/privacy-policy#free-tools"
                className="text-ink decoration-action underline decoration-2 underline-offset-2"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </form>
        )}

        <p className="mt-4 text-center">
          <a
            href={STRATEGY_CALL_HREF}
            {...STRATEGY_CALL_LINK_PROPS}
            className="text-ink-muted hover:text-action decoration-action focus-visible:outline-action rounded-sm text-sm font-medium underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Or book a call
          </a>
        </p>
      </div>
    </dialog>
  );
}
