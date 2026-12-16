"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { navSectionFor } from "@/components/admin/nav-config";
import { ArrowLeftIcon } from "@/components/admin/ui/icons";

/** The top bar's slot a scrolled-away page header condenses into (see `admin-top-bar.tsx`). */
export const PAGE_TITLE_SLOT_ID = "admin-page-title-slot";

/**
 * Every `/admin` page's header: a small-caps eyebrow naming the nav group
 * (from the URL unless `eyebrow` is given), the title in Playfair, one meta
 * line, and the page's actions on the right.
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
  actions,
  meta,
}: {
  title: ReactNode;
  /** Overrides the nav group; `null` hides the eyebrow. */
  eyebrow?: ReactNode | null;
  description?: ReactNode;
  back?: { href: string; label: string };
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
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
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
              {actions ? <div className="ml-auto hidden shrink-0 items-center gap-2 md:flex">{actions}</div> : null}
            </div>,
            slot,
          )
        : null}
    </header>
  );
}
