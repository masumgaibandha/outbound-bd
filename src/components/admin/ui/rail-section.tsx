"use client";

import { useEffect, useId, useState, type ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";
import { ChevronDownIcon } from "@/components/admin/ui/icons";

/**
 * One block of a record's right rail (contact, source, follow-up...). From
 * `lg` up it is always open, a small-caps heading over its content. Below
 * `lg`, where the rail sits above the history, the heading is a button
 * that folds the section, so the history is a short scroll away. The
 * content is always in the page (hidden by CSS when folded), never a
 * second copy. A link to the section's `id` (a quick action) unfolds it.
 */
export function RailSection({
  title,
  id,
  defaultOpen = false,
  summary,
  children,
}: {
  title: ReactNode;
  /** Anchor for quick-action links, e.g. `follow-up`. */
  id?: string;
  /** Open on a phone at first. Always open from `lg`. */
  defaultOpen?: boolean;
  /** A one-line digest shown beside the title while folded on a phone. */
  summary?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = `rail${useId().replace(/:/g, "")}`;

  useEffect(() => {
    if (!id) return;
    const openIfTargeted = () => {
      if (window.location.hash === `#${id}`) setOpen(true);
    };
    openIfTargeted();
    window.addEventListener("hashchange", openIfTargeted);
    return () => window.removeEventListener("hashchange", openIfTargeted);
  }, [id]);

  return (
    <section id={id} className="scroll-mt-24 border-b border-hairline last:border-b-0 lg:py-5 lg:first:pt-0">
      <h2 className="font-sans">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-12 w-full items-center gap-3 text-left lg:pointer-events-none lg:min-h-0"
        >
          <span className="text-[0.7rem] font-semibold tracking-[0.18em] text-ink uppercase">{title}</span>
          {summary && !open ? <span className="min-w-0 flex-1 truncate text-sm text-ink-muted lg:hidden">{summary}</span> : null}
          <ChevronDownIcon
            className={cx("ml-auto size-4 shrink-0 text-ink-muted transition-transform lg:hidden", open && "rotate-180")}
          />
        </button>
      </h2>
      <div id={contentId} className={cx("pb-5 lg:block lg:pt-3 lg:pb-0", open ? "block" : "max-lg:hidden")}>
        {children}
      </div>
    </section>
  );
}
