"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";

import { openSignInDialog } from "@/components/admin/auth/session-expired-notice";
import { cx } from "@/components/admin/ui/cx";
import { SearchIcon } from "@/components/admin/ui/icons";
import type { SearchGroup } from "@/lib/agency-admin/search";

const MIN_LENGTH = 2;
const DEBOUNCE_MS = 150;
const LISTBOX_ID = "admin-search-results";

type Outcome =
  | { q: string; status: "done"; groups: SearchGroup[] }
  | { q: string; status: "error" | "signed-out" };

const noSubscribe = () => () => {};
const isApplePlatform = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/**
 * Global search: the top bar's Search button, or Ctrl+K (Cmd+K on a Mac)
 * anywhere in the admin, opens a palette over the page. It searches leads,
 * clients, inbox orders (by MO- reference) and blog posts on the server
 * (`/admin/search`, signed-in only) and lists a few of each, grouped by
 * type. Up and Down move through the results, Enter opens one, Escape
 * closes. A combobox over a listbox, so a screen reader hears each result
 * as it is reached. Results are links, so a click (or Ctrl or Cmd click)
 * works like any other link.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const apple = useSyncExternalStore(noSubscribe, isApplePlatform, () => false);

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const trimmed = query.trim();

  useEffect(() => {
    if (!open || trimmed.length < MIN_LENGTH) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/admin/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        // Signed out, the proxy answers with the sign-in page instead of JSON.
        if (response.status === 401 || response.redirected || !response.headers.get("content-type")?.includes("json")) {
          setOutcome({ q: trimmed, status: "signed-out" });
          return;
        }
        if (!response.ok) throw new Error(`Search failed: ${response.status}`);
        const data = (await response.json()) as { groups: SearchGroup[] };
        setOutcome({ q: trimmed, status: "done", groups: data.groups });
      } catch (error) {
        if (!controller.signal.aborted) setOutcome({ q: trimmed, status: "error" });
        void error;
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, trimmed]);

  const current = outcome && outcome.q === trimmed ? outcome : null;
  const groups = current?.status === "done" ? current.groups : [];
  const flat = groups.flatMap((group) => group.results);
  const activeIndex = flat.length === 0 ? -1 : Math.min(active, flat.length - 1);
  const optionId = (index: number) => `${LISTBOX_ID}-${index}`;

  function close() {
    setOpen(false);
  }

  function openResult(index: number) {
    document.getElementById(optionId(index))?.click();
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (flat.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = (activeIndex + step + flat.length) % flat.length;
      setActive(next);
      document.getElementById(optionId(next))?.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (activeIndex >= 0) openResult(activeIndex);
    }
  }

  let status: string;
  if (trimmed.length < MIN_LENGTH) status = "Type at least 2 characters: a name, email, company, MO- reference or post title.";
  else if (!current) status = "Searching…";
  else if (current.status === "signed-out") status = "Your session has ended.";
  else if (current.status === "error") status = "Search failed. Try again.";
  else if (flat.length === 0) status = `Nothing found for "${trimmed}".`;
  else status = `${flat.length} ${flat.length === 1 ? "result" : "results"}.`;

  /** Where each group's results start in the flat list, for their option ids. */
  const groupStarts = groups.map((_, groupIndex) =>
    groups.slice(0, groupIndex).reduce((total, group) => total + group.results.length, 0),
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        aria-label="Search"
        className={cx(
          "flex h-9 shrink-0 items-center gap-2 rounded-md border border-hairline bg-surface px-2.5 text-sm text-ink-muted transition-colors hover:border-ink-muted/40 hover:text-ink",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
          "md:w-full md:max-w-xs md:px-3 md:group-has-[[data-condensed-title]]/topbar:w-auto",
        )}
      >
        <SearchIcon className="size-4 shrink-0" />
        <span className="hidden flex-1 text-left md:inline md:group-has-[[data-condensed-title]]/topbar:hidden">Search</span>
        <kbd className="hidden rounded border border-hairline bg-canvas px-1.5 font-sans text-[0.7rem] text-ink-muted md:inline md:group-has-[[data-condensed-title]]/topbar:hidden">
          {apple ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Search the admin"
        onClose={() => {
          setOpen(false);
          triggerRef.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="mx-auto mt-[10vh] w-[min(40rem,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-xl border border-hairline bg-surface p-0 text-ink shadow-[0_24px_64px_rgba(26,24,21,0.25)] backdrop:bg-ink/40"
      >
        {open ? (
          <div className="flex max-h-[70vh] flex-col">
            <div className="flex items-center gap-3 border-b border-hairline px-4">
              <SearchIcon className="size-5 shrink-0 text-ink-muted" />
              <input
                autoFocus
                type="text"
                role="combobox"
                aria-label="Search leads, clients, inbox orders and blog posts"
                aria-expanded={flat.length > 0}
                aria-controls={LISTBOX_ID}
                aria-autocomplete="list"
                aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKeyDown}
                placeholder="Search leads, clients, orders, posts"
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={close}
                className="rounded border border-hairline px-1.5 py-0.5 text-xs text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              >
                Esc
                <span className="sr-only"> to close search</span>
              </button>
            </div>

            <div id={LISTBOX_ID} role="listbox" aria-label="Search results" className="flex-1 overflow-y-auto py-2">
              {groups.map((group, groupIndex) => (
                <div key={group.key} role="group" aria-labelledby={`${LISTBOX_ID}-${group.key}`} className="py-1">
                  <div
                    id={`${LISTBOX_ID}-${group.key}`}
                    role="presentation"
                    className="px-4 pt-1 pb-1.5 text-[0.65rem] font-semibold tracking-[0.16em] text-ink-muted uppercase"
                  >
                    {group.label}
                  </div>
                  {group.results.map((result, resultIndex) => {
                    const position = groupStarts[groupIndex] + resultIndex;
                    const selected = position === activeIndex;
                    return (
                      <Link
                        key={`${group.key}-${result.id}`}
                        id={optionId(position)}
                        href={result.href}
                        role="option"
                        aria-selected={selected}
                        tabIndex={-1}
                        onClick={close}
                        onMouseMove={() => {
                          if (!selected) setActive(position);
                        }}
                        className={cx(
                          "mx-2 flex flex-col rounded-md px-3 py-2",
                          selected ? "bg-canvas-alt text-ink" : "text-ink",
                        )}
                      >
                        <span className="truncate text-sm font-medium">{result.title}</span>
                        {result.subtitle ? <span className="truncate text-xs text-ink-muted">{result.subtitle}</span> : null}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-hairline px-4 py-2.5 text-xs text-ink-muted">
              <p role="status" aria-live="polite">
                {status}
                {current?.status === "signed-out" ? (
                  <>
                    {" "}
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        openSignInDialog();
                      }}
                      className="font-semibold text-action underline underline-offset-2"
                    >
                      Sign in again
                    </button>
                  </>
                ) : null}
              </p>
              <p className="hidden shrink-0 sm:block" aria-hidden="true">
                ↑ ↓ to move · Enter to open
              </p>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
