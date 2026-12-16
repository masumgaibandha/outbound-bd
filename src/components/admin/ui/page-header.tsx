"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { navSectionFor } from "@/components/admin/nav-config";
import { adminButtonClass } from "@/components/admin/ui/button";
import { cx } from "@/components/admin/ui/cx";
import { ArrowLeftIcon, MoreIcon } from "@/components/admin/ui/icons";

/** The top bar's slot a scrolled-away page header condenses into (see `admin-top-bar.tsx`). */
export const PAGE_TITLE_SLOT_ID = "admin-page-title-slot";

/**
 * Every `/admin` page's header: a small-caps eyebrow naming the nav group
 * (from the URL unless `eyebrow` is given), the title in Playfair, one meta
 * line, and the page's actions on the right.
 *
 * Actions come in three slots, in this order: `views` (a view switch such
 * as Table/Board), `secondaryActions` (Import, Download CSV and the like)
 * and `actions` (the primary action, last). On a phone (below `sm`) only
 * the view switch and the primary action stay on the row, so it never
 * wraps into three: the secondary ones move into a "More" menu. Each
 * action is in the page once, restyled by CSS, never a second copy.
 *
 * `moreActions` are rare or destructive actions (Delete lead) that should
 * never sit on the row: they live in the "More" menu at every width, and
 * any `secondaryActions` join them there.
 *
 * Once the title scrolls under the sticky top bar, a compact copy (eyebrow,
 * title, actions) shows inside the top bar, so the page's actions stay one
 * click away. The full header is never duplicated while it is on screen,
 * and the compact copy only exists in the browser after a scroll.
 */
export function PageHeader({
  title,
  eyebrow,
  description,
  back,
  views,
  secondaryActions,
  moreActions,
  actions,
  meta,
}: {
  title: ReactNode;
  /** Overrides the nav group; `null` hides the eyebrow. */
  eyebrow?: ReactNode | null;
  description?: ReactNode;
  back?: { href: string; label: string };
  /** A view switch (Table/Board), kept on the row at every width. */
  views?: ReactNode;
  /** Links and buttons that fold into "More" below `sm`. */
  secondaryActions?: ReactNode;
  /** Rare or destructive actions, always inside the "More" menu. */
  moreActions?: ReactNode;
  /** The page's primary action, always on the row. */
  actions?: ReactNode;
  /** Shown first on the meta line, e.g. a stage or a timestamp. */
  meta?: ReactNode;
}) {
  const pathname = usePathname();
  const section = eyebrow === undefined ? navSectionFor(pathname) : eyebrow;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [condensed, setCondensed] = useState(false);

  useEffect(() => {
    const element = titleRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    // The top bar is 3.5rem tall: the title counts as gone once it is under it.
    const observer = new IntersectionObserver(
      ([entry]) => setCondensed(!entry.isIntersecting && entry.boundingClientRect.top < 64),
      { rootMargin: "-56px 0px 0px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const slot = condensed ? document.getElementById(PAGE_TITLE_SLOT_ID) : null;

  return (
    <header className="mb-6 lg:mb-8">
      {back ? (
        <Link
          href={back.href}
          className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeftIcon className="size-4" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="min-w-0">
          {section ? (
            <p className="text-[0.68rem] font-semibold tracking-[0.18em] text-ink-muted uppercase">{section}</p>
          ) : null}
          <h1 ref={titleRef} className="mt-1 font-heading text-3xl leading-tight text-ink sm:text-[2.25rem]">
            {title}
          </h1>
          {meta || description ? (
            <div className="mt-2 flex max-w-3xl flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed text-ink-muted">
              {meta}
              {meta && description ? <span aria-hidden="true">·</span> : null}
              {description ? <span>{description}</span> : null}
            </div>
          ) : null}
        </div>
        {views || secondaryActions || moreActions || actions ? (
          <div className="flex items-center gap-2 max-sm:w-full sm:flex-wrap">
            {views}
            {secondaryActions || moreActions ? (
              <HeaderMoreMenu always={Boolean(moreActions)}>
                {secondaryActions}
                {moreActions}
              </HeaderMoreMenu>
            ) : null}
            {actions}
          </div>
        ) : null}
      </div>
      {slot
        ? createPortal(
            <div data-condensed-title="" className="flex min-w-0 flex-1 items-center gap-3">
              {section ? (
                <span className="hidden text-[0.65rem] font-semibold tracking-[0.18em] text-ink-muted uppercase sm:inline">
                  {section}
                </span>
              ) : null}
              <span aria-hidden="true" className="truncate font-heading text-lg text-ink">
                {title}
              </span>
              {views || actions ? (
                <div className="ml-auto hidden shrink-0 items-center gap-2 md:flex">
                  {views}
                  {actions}
                </div>
              ) : null}
            </div>,
            slot,
          )
        : null}
    </header>
  );
}

/**
 * The secondary actions: inline from `sm` up (the wrappers are
 * `display: contents`, so each action is a flex item of the header row),
 * and below `sm` a "More" button that opens them as a menu at the end of
 * the row. Escape, a click outside and choosing an action close it. With
 * `always` it is a menu at every width, at the end of the row.
 */
function HeaderMoreMenu({ children, always = false }: { children: ReactNode; always?: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = `header-more${useId().replace(/:/g, "")}`;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cx("relative max-sm:order-last max-sm:ml-auto", always ? "sm:order-last" : "sm:contents")}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className={adminButtonClass({ variant: "secondary", className: cx("size-10 px-0", !always && "sm:hidden") })}
      >
        <MoreIcon className="size-5" strokeWidth={2.75} />
        <span className="sr-only">More actions</span>
      </button>
      <div
        id={menuId}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a, button")) setOpen(false);
        }}
        className={
          always
            ? cx(
                open ? "flex" : "hidden",
                "absolute top-full right-0 z-40 mt-2 w-56 flex-col gap-0.5",
                "rounded-lg border border-hairline bg-surface p-1.5 shadow-[0_8px_24px_rgba(26,24,21,0.12)]",
                "*:h-11 *:w-full *:justify-start *:border-transparent *:bg-transparent *:px-3",
              )
            : cx(
                open ? "max-sm:flex" : "max-sm:hidden",
                "max-sm:absolute max-sm:top-full max-sm:right-0 max-sm:z-40 max-sm:mt-2 max-sm:w-56 max-sm:flex-col max-sm:gap-0.5",
                "max-sm:rounded-lg max-sm:border max-sm:border-hairline max-sm:bg-surface max-sm:p-1.5 max-sm:shadow-[0_8px_24px_rgba(26,24,21,0.12)]",
                "max-sm:*:h-11 max-sm:*:w-full max-sm:*:justify-start max-sm:*:border-transparent max-sm:*:bg-transparent max-sm:*:px-3",
                "sm:contents",
              )
        }
      >
        {children}
      </div>
    </div>
  );
}
