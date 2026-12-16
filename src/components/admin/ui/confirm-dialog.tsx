"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])";

/**
 * A modal confirmation for an action that can't be undone, such as deleting
 * a lead. Rendered into `document.body`, so it works from inside a menu
 * that hides itself once an item is chosen. Focus starts on the element
 * marked `data-autofocus` (put it on Cancel, so Enter never confirms by
 * accident), stays inside the dialog while it is open, and goes back to
 * whatever had it before. Escape and a click on the backdrop cancel,
 * except while `busy`.
 *
 * `footer` holds the buttons, primary last. The confirming button is the
 * terracotta primary (`adminButtonClass()`), the only one in the dialog.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  footer,
  onCancel,
  busy = false,
}: {
  open: boolean;
  title: ReactNode;
  children?: ReactNode;
  footer: ReactNode;
  onCancel: () => void;
  busy?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const baseId = `confirm${useId().replace(/:/g, "")}`;
  const titleId = `${baseId}-title`;
  const bodyId = `${baseId}-body`;

  useEffect(() => {
    if (!open) return;
    const returnTo = document.activeElement;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("[data-autofocus]") ?? panel?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    return () => {
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (!busy) onCancel();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 font-sans sm:items-center sm:p-5">
      <div
        className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={() => {
          if (!busy) onCancel();
        }}
      />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={children ? bodyId : undefined}
        className="relative w-full max-w-md rounded-2xl border border-hairline bg-surface px-6 py-6 shadow-2xl sm:px-7"
      >
        <h2 id={titleId} className="font-heading text-2xl leading-tight text-ink">
          {title}
        </h2>
        {children ? (
          <div id={bodyId} className="mt-3 flex flex-col gap-3 text-sm leading-relaxed text-ink-muted">
            {children}
          </div>
        ) : null}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}
