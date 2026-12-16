"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { cx } from "@/components/admin/ui/cx";

export interface ViewTab {
  href: string;
  label: string;
  count?: number;
  active?: boolean;
  /** Terracotta count, for a view of things that are late. */
  overdue?: boolean;
}

/**
 * Saved views of one list, as tabs on a hairline rule: each tab is a URL,
 * so a view can be bookmarked. The active tab is ink with an ink
 * underline; a late count is terracotta.
 *
 * On a narrow screen the strip scrolls sideways inside its own row, never
 * the page, and a fade at the edge shows there is more. The fades follow
 * the scroll position once the page is running; before that, the end fade
 * shows on phones only, where six tabs never fit. The active tab is
 * scrolled into view inside the strip (setting the strip's own
 * `scrollLeft`, never `scrollIntoView`, which could move the page too).
 */
export function ViewTabs({ tabs, label, className }: { tabs: ViewTab[]; label: string; className?: string }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<{ start: boolean; end: boolean } | null>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const active = scroller.querySelector<HTMLElement>("[aria-current=page]");
    if (active && active.offsetLeft + active.offsetWidth > scroller.clientWidth) {
      scroller.scrollLeft = active.offsetLeft - 16;
    }
    const update = () =>
      setEdges({
        start: scroller.scrollLeft > 1,
        end: scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1,
      });
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, []);

  const fade = "pointer-events-none absolute inset-y-0 w-10 transition-opacity duration-150";

  return (
    <nav aria-label={label} className={cx("relative -mx-4 sm:mx-0", className)}>
      <div
        ref={scrollerRef}
        data-view-tabs-scroller=""
        className="relative overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        <ul className="flex min-w-max gap-5 border-b border-hairline">
          {tabs.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={cx(
                  "-mb-px inline-flex h-11 items-center gap-2 border-b-2 text-sm whitespace-nowrap transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action",
                  tab.active
                    ? "border-ink font-semibold text-ink"
                    : "border-transparent text-ink-muted hover:border-hairline hover:text-ink",
                )}
              >
                {tab.label}
                {tab.count !== undefined ? (
                  <span
                    className={cx(
                      "rounded-full px-1.5 text-xs tabular-nums",
                      tab.overdue && tab.count > 0
                        ? "font-semibold text-action"
                        : tab.active
                          ? "bg-canvas-alt text-ink"
                          : "text-ink-muted",
                    )}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <span
        aria-hidden="true"
        data-fade="start"
        className={cx(fade, "left-0 bg-linear-to-r from-canvas to-transparent", edges?.start ? "opacity-100" : "opacity-0")}
      />
      <span
        aria-hidden="true"
        data-fade="end"
        className={cx(
          fade,
          "right-0 bg-linear-to-l from-canvas to-transparent",
          edges === null ? "opacity-100 sm:opacity-0" : edges.end ? "opacity-100" : "opacity-0",
        )}
      />
    </nav>
  );
}
