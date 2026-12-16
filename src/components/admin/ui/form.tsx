import type { ReactNode } from "react";

import { SessionExpiredNotice, isSessionExpiredMessage } from "@/components/admin/auth/session-expired-notice";
import { cx } from "@/components/admin/ui/cx";

/**
 * Form control classes and the labelled-field wrapper shared by every
 * `/admin` form, so inputs look and behave the same on every page.
 */

const CONTROL =
  "w-full rounded-lg border border-hairline bg-surface px-3 text-sm text-ink shadow-[inset_0_1px_1px_rgba(26,24,21,0.03)] " +
  "placeholder:text-ink-muted/70 transition-colors hover:border-ink-muted/40 " +
  "focus:border-action focus:outline-none focus:ring-2 focus:ring-action/20 " +
  "disabled:cursor-not-allowed disabled:bg-canvas-alt disabled:text-ink-muted " +
  "aria-[invalid=true]:border-error";

export const inputClass = cx(CONTROL, "h-10");
export const selectClass = cx(CONTROL, "h-10 pr-8");
export const textareaClass = cx(CONTROL, "py-2 leading-relaxed");
export const checkboxClass = "size-4 rounded border-hairline accent-action";
export const labelClass = "text-xs font-semibold tracking-wide text-ink-muted uppercase";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      {htmlFor ? (
        <label htmlFor={htmlFor} className={labelClass}>
          {label}
        </label>
      ) : (
        <span className={labelClass}>{label}</span>
      )}
      {children}
      {error ? (
        <p className="text-xs text-error">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/** The one-line result of a Server Action: green for success, crimson for failure. Announced to screen readers. */
export function FormMessage({ ok, message, className }: { ok: boolean; message: string; className?: string }) {
  if (!message) return null;
  if (isSessionExpiredMessage(message)) return <SessionExpiredNotice className={className} />;
  return (
    <p role="status" className={cx("text-sm font-medium", ok ? "text-success" : "text-error", className)}>
      {message}
    </p>
  );
}
