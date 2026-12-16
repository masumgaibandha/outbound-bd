"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { adminButtonClass } from "@/components/admin/ui/button";
import { cx } from "@/components/admin/ui/cx";
import { inputClass } from "@/components/admin/ui/form";
import { CloseIcon, PlusIcon, SearchIcon } from "@/components/admin/ui/icons";

export interface ActiveFilter {
  /** e.g. "Stage: New". */
  label: string;
  /** The current URL without this one filter. */
  removeHref: string;
}

/**
 * The filter row of every `/admin` list: a search box, "+ Filter", and one
 * removable chip per filter in use. One GET form, so a filtered view is a
 * URL that can be bookmarked, and the page stays a server component.
 *
 * "+ Filter" opens the filter fields (`children`): a popover under the
 * button from `md` up, a bottom sheet over the page below it. Escape, the
 * close button or a tap on the backdrop closes it, and focus returns to
 * the button. The fields stay in the form while closed, so a search keeps
 * the other filters. Empty fields are left out of the URL.
 */
export function ListToolbar({
  action,
  search,
  hidden = {},
  active,
  clearHref,
  children,
  sheetTitle = "Filters",
}: {
  /** The list's path, e.g. `/admin/leads`. */
  action: string;
  search?: { name?: string; label: string; placeholder: string; defaultValue?: string };
  /** Params to keep on submit, such as the current view. */
  hidden?: Record<string, string | undefined>;
  active: ActiveFilter[];
  clearHref: string;
  /** The filter fields shown by "+ Filter". */
  children?: ReactNode;
  sheetTitle?: string;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, "");
  const panelId = `filters-${uid}`;
  const titleId = `filters-title-${uid}`;
  const searchId = `search-${uid}`;

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  /** Leaves empty fields out of the URL: a disabled control isn't submitted. */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    for (const element of Array.from(event.currentTarget.elements)) {
      if (
        (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) &&
        element.name &&
        element.value.trim() === ""
      ) {
        element.disabled = true;
      }
    }
  }

  return (
    <form method="GET" action={action} onSubmit={onSubmit} role="search" aria-label={search?.label ?? sheetTitle}>
      {Object.entries(hidden).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
      {/* The default button, so Enter in the search box submits even while the filters are closed. */}
      <button type="submit" tabIndex={-1} aria-hidden="true" className="sr-only">
        Search
      </button>
      <div className="flex flex-wrap items-center gap-2">
        {search ? (
          <div className="relative w-full min-w-0 sm:w-72">
            <label htmlFor={searchId} className="sr-only">
              {search.label}
            </label>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              id={searchId}
              type="search"
              name={search.name ?? "q"}
              defaultValue={search.defaultValue ?? ""}
              placeholder={search.placeholder}
              className={cx(inputClass, "pl-9")}
            />
          </div>
        ) : null}

        {children ? (
          <div ref={rootRef} className="relative">
            <button
              ref={buttonRef}
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((value) => !value)}
              className={adminButtonClass({ variant: "secondary", className: "h-10" })}
            >
              <PlusIcon className="size-4" />
              Filter
            </button>

            {/* Backdrop for the mobile sheet. */}
            {open ? (
              <div aria-hidden="true" className="fixed inset-0 z-40 bg-ink/30 md:hidden" onClick={close} />
            ) : null}
            <div
              ref={panelRef}
              id={panelId}
              role="dialog"
              aria-labelledby={titleId}
              hidden={!open}
              className={cx(
                "fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-2xl border-t border-hairline bg-surface px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]",
                "md:absolute md:inset-x-auto md:bottom-auto md:left-0 md:mt-2 md:max-h-none md:w-[22rem] md:rounded-lg md:border md:pb-5 md:shadow-[0_8px_24px_rgba(26,24,21,0.12)]",
              )}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline md:hidden" aria-hidden="true" />
              <div className="flex items-center justify-between gap-3">
                <h2 id={titleId} className="text-[0.7rem] font-semibold tracking-[0.16em] text-ink uppercase">
                  {sheetTitle}
                </h2>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close filters"
                  className={adminButtonClass({ variant: "ghost", size: "sm", className: "size-9 px-0" })}
                >
                  <CloseIcon className="size-4" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-1">{children}</div>
              <div className="mt-5 flex items-center gap-2">
                <button type="submit" className={adminButtonClass({ className: "flex-1" })}>
                  Apply filters
                </button>
                <Link href={clearHref} className={adminButtonClass({ variant: "ghost" })}>
                  Clear all
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        {search && !children ? (
          <button type="submit" className={adminButtonClass({ variant: "secondary", className: "h-10" })}>
            Search
          </button>
        ) : null}

        {active.length > 0 ? (
          <ul aria-label="Filters in use" className="flex flex-wrap items-center gap-2">
            {active.map((filter) => (
              <li key={filter.removeHref}>
                <Link
                  href={filter.removeHref}
                  aria-label={`Remove filter ${filter.label}`}
                  className={cx(
                    "inline-flex h-8 items-center gap-1.5 rounded-full border border-ink bg-ink pr-2.5 pl-3.5 text-sm font-medium text-on-dark transition-colors hover:bg-ink/85",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                  )}
                >
                  {filter.label}
                  <CloseIcon className="size-3.5" />
                </Link>
              </li>
            ))}
            {active.length > 1 ? (
              <li>
                <Link href={clearHref} className={adminButtonClass({ variant: "ghost", size: "sm" })}>
                  Clear all
                </Link>
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </form>
  );
}
