"use client";

import { useRef, useState, type FormEvent } from "react";

import { buttonClass } from "@/components/public/button";
import { Honeypot } from "@/components/public/form-fields";
import { workspaceWaitlistSchema } from "@/lib/workspace-waitlist-schema";

type FieldName = "name" | "email" | "company";

const FIELDS: { name: FieldName; label: string; type: string; autoComplete: string }[] = [
  { name: "name", label: "Name", type: "text", autoComplete: "name" },
  { name: "email", label: "Work email", type: "email", autoComplete: "email" },
  { name: "company", label: "Company", type: "text", autoComplete: "organization" },
];

const inputClass =
  "border-on-dark/20 bg-on-dark/5 text-on-dark placeholder:text-on-dark-muted/70 w-full rounded-xl border px-3.5 py-2.5 text-sm transition-colors focus:border-action-dark focus:ring-action-dark/25 focus:ring-2 focus:outline-none aria-[invalid=true]:border-action-dark";

/**
 * "Currently full, join the waitlist": name, email and company, posted to
 * `/api/workspace-waitlist`. Sits inside the dark workspace card, so it uses
 * the on-dark tokens.
 */
export function WorkspaceWaitlistForm() {
  const startedAt = useRef<number>(0);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      company: String(formData.get("company") ?? ""),
    };
    const parsed = workspaceWaitlistSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as FieldName] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/workspace-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          honeypot: String(formData.get("hp_confirm") ?? ""),
          startedAt: startedAt.current || undefined,
        }),
      });
      const json = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string; fieldErrors?: Partial<Record<FieldName, string>> }
        | null;
      if (response.ok && json?.ok) {
        setDone(true);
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

  if (done) {
    return (
      <p role="status" className="border-on-dark/15 text-on-dark mt-6 rounded-xl border p-4 text-sm leading-relaxed">
        You&apos;re on the waitlist. We&apos;ll email you as soon as a workspace opens up.
      </p>
    );
  }

  return (
    <form
      onSubmit={submit}
      onFocus={() => {
        if (!startedAt.current) startedAt.current = Date.now();
      }}
      noValidate
      className="relative mt-6 flex flex-col gap-3"
      aria-label="Join the sending workspace waitlist"
    >
      <Honeypot />
      {FIELDS.map((field) => (
        <div key={field.name}>
          <label htmlFor={`waitlist-${field.name}`} className="text-on-dark-muted text-xs font-semibold">
            {field.label}
          </label>
          <input
            id={`waitlist-${field.name}`}
            name={field.name}
            type={field.type}
            autoComplete={field.autoComplete}
            aria-invalid={errors[field.name] ? true : undefined}
            aria-describedby={errors[field.name] ? `waitlist-${field.name}-error` : undefined}
            className={`${inputClass} mt-1`}
          />
          {errors[field.name] ? (
            <p id={`waitlist-${field.name}-error`} className="text-action-dark mt-1 text-xs font-medium">
              {errors[field.name]}
            </p>
          ) : null}
        </div>
      ))}
      {formError ? (
        <p role="alert" className="text-action-dark text-sm font-medium">
          {formError}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        aria-busy={submitting}
        className={buttonClass({ tone: "onDark", fullWidth: true, className: "mt-1 disabled:opacity-70" })}
      >
        {submitting ? "Joining…" : "Join the waitlist"}
      </button>
    </form>
  );
}
