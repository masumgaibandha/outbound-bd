"use client";

import { useActionState } from "react";

import { signInAction, type SignInFormState } from "@/app/admin/login/actions";
import { checkboxClass, inputClass } from "@/components/admin/ui/form";

const INITIAL: SignInFormState = { ok: false, message: "" };

const LABEL = "block text-sm font-medium text-ink";

/** The `/admin/login` form: email, password, "Keep me signed in". */
export function AdminLoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signInAction, INITIAL);

  return (
    <form action={action} className="mt-8 flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="admin-email" className={LABEL}>
          Email
        </label>
        <input
          id="admin-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          className={`mt-1.5 ${inputClass}`}
        />
      </div>
      <div>
        <label htmlFor="admin-password" className={LABEL}>
          Password
        </label>
        <input
          id="admin-password"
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

      {state.message ? (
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
