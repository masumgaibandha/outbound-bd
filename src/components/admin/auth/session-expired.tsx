"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { signInAgainAction, type SignInFormState } from "@/app/admin/login/actions";
import { checkboxClass, inputClass } from "@/components/admin/ui/form";
import { SESSION_EXPIRED_EVENT } from "@/components/admin/auth/session-expired-notice";

/**
 * The in-place "Sign in again" dialog, mounted once by the admin layout when
 * the sign-in page is on. Opened by `SessionExpiredNotice`
 * (`session-expired-notice.tsx`). Signing in sets a fresh session cookie
 * without leaving the page, so every field keeps what was typed and the
 * last action can simply be repeated.
 */

const INITIAL: SignInFormState = { ok: false, message: "" };
const LABEL = "block text-sm font-medium text-ink";

function SignInAgainForm({ onDone }: { onDone: (message: string) => void }) {
  const [state, action, pending] = useActionState(signInAgainAction, INITIAL);

  useEffect(() => {
    if (state.ok) onDone(state.message);
  }, [state, onDone]);

  return (
    <form action={action} className="mt-6 flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor="reauth-email" className={LABEL}>
          Email
        </label>
        <input
          id="reauth-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          className={`mt-1.5 ${inputClass}`}
        />
      </div>
      <div>
        <label htmlFor="reauth-password" className={LABEL}>
          Password
        </label>
        <input
          id="reauth-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={`mt-1.5 ${inputClass}`}
        />
      </div>
      <label className="flex items-center gap-2.5 text-sm text-ink-muted">
        <input type="checkbox" name="keep" className={checkboxClass} />
        Keep me signed in
      </label>
      {!state.ok && state.message ? (
        <p role="alert" className="rounded-lg border border-error/25 bg-error/5 px-3.5 py-2.5 text-sm text-error">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-lg bg-action text-sm font-semibold text-white shadow-sm transition-colors hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:opacity-60"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}

const DONE_NOTICE_MS = 8000;

/** Mounted once by the admin layout when the sign-in page is on. */
export function SessionExpiredDialog() {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  // A fresh form (empty fields, no old error) every time it opens.
  const [formKey, setFormKey] = useState(0);
  const returnFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    function onExpired() {
      returnFocusRef.current = document.activeElement;
      setDone(null);
      setFormKey((key) => key + 1);
      setOpen(true);
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) return;
    const target = returnFocusRef.current;
    if (target instanceof HTMLElement) target.focus();
  }, [open]);

  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setDone(null), DONE_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [done]);

  function handleDone(message: string) {
    setOpen(false);
    setDone(message);
  }

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reauth-title"
            className="relative w-full max-w-sm rounded-2xl border border-hairline bg-surface px-7 py-8 font-sans shadow-2xl"
          >
            <h2 id="reauth-title" className="font-heading text-2xl text-ink">
              Sign in again
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Your session has ended. Sign in to carry on. Everything on this page stays as it is.
            </p>
            <SignInAgainForm key={formKey} onDone={handleDone} />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 w-full text-center text-sm text-ink-muted hover:text-ink"
            >
              Not now
            </button>
          </div>
        </div>
      ) : null}
      {done ? (
        <p
          role="status"
          className="fixed right-5 bottom-5 z-50 max-w-sm rounded-xl bg-ink px-4 py-3 text-sm text-on-dark shadow-lg"
        >
          {done}
        </p>
      ) : null}
    </>
  );
}
