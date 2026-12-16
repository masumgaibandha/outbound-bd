import type { ReactNode } from "react";

import { SessionExpiredNotice, isSessionExpiredMessage } from "@/components/admin/auth/session-expired-notice";
import { cx } from "@/components/admin/ui/cx";

/**
 * Form control classes and the labelled-field wrapper shared by every
 * `/admin` form, so inputs look and behave the same on every page.
 */

const CONTROL =
  "w-full rounded-lg border border-hairline bg-surface px-3 text-sm text-ink shadow-[inset_0_1px_1px_rgba(26,24,21,0.03)] " +
  "placeholder:text-ink-muted transition-colors hover:border-ink-muted/40 " +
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

/**
 * One part of a long form: a small-caps title on a hairline rule, an
 * optional line of help, then its fields in one column. Forms are a single
 * column of these, never boxes.
 */
export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    // No rule of its own when it opens the form or follows the page header, which has one.
    <section className={cx("border-t border-hairline pt-5 first:border-t-0 first:pt-0 [header+&]:border-t-0 [header+&]:pt-0", className)}>
      <h2 className="font-sans text-[0.7rem] font-semibold tracking-[0.18em] text-ink uppercase">{title}</h2>
      {description ? <p className="mt-1 text-sm leading-relaxed text-ink-muted">{description}</p> : null}
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  );
}

/**
 * The row that saves a form: the result message on the left, the buttons
 * on the right. Below `lg` it sticks to the bottom of the screen, just
 * above the tab bar, so Save is always one tap away while scrolling a long
 * form. From `lg` it sits under the form (`sticky="phone"`) or stays stuck
 * to the bottom (`sticky="always"`, for the long content editors).
 *
 * It spans the page's side padding on phones, so place it directly in
 * `AdminPage` (or a form that is).
 */
export function SaveBar({
  children,
  message,
  sticky = "phone",
  className,
}: {
  /** The buttons, primary last. */
  children: ReactNode;
  /** Usually a `FormMessage`, or a quiet status line. */
  message?: ReactNode;
  sticky?: "phone" | "always";
  className?: string;
}) {
  return (
    <div
      data-save-bar=""
      className={cx(
        "sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-8 flex flex-wrap items-center justify-end gap-x-3 gap-y-2",
        "border-t border-hairline bg-canvas/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6",
        sticky === "always"
          ? "lg:bottom-0 lg:-mx-10 lg:px-10"
          : "lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pt-5 lg:pb-0 lg:backdrop-blur-none",
        className,
      )}
    >
      {message ? <div className="mr-auto min-w-0">{message}</div> : null}
      <div className="flex items-center gap-3">{children}</div>
    </div>
  );
}
