import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";

/**
 * A record's page (a lead, a client): the main column (its history) and a
 * right rail of facts and quick actions on a hairline rule. The rail comes
 * first in the page, so on a phone, where the columns stack, its sections
 * (collapsible there, see `RailSection`) sit above the history.
 */
export function DetailLayout({ rail, children, railLabel }: { rail: ReactNode; children: ReactNode; railLabel: string }) {
  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <aside
        aria-label={railLabel}
        className="flex min-w-0 flex-col border-b border-hairline lg:order-last lg:border-b-0 lg:border-l lg:pl-8"
      >
        {rail}
      </aside>
      <div className="flex min-w-0 flex-col gap-10">{children}</div>
    </div>
  );
}

/** A main-column block: a small-caps heading on a rule, then its content. */
export function MainSection({
  title,
  id,
  note,
  children,
  className,
}: {
  title: ReactNode;
  id?: string;
  note?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id ? `${id}-title` : undefined} id={id} className={cx("scroll-mt-24", className)}>
      <div className="flex items-baseline justify-between gap-4 border-b border-hairline pb-2">
        <h2 id={id ? `${id}-title` : undefined} className="font-sans text-[0.7rem] font-semibold tracking-[0.18em] text-ink uppercase">
          {title}
        </h2>
        {note ? <span className="text-xs text-ink-muted">{note}</span> : null}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}
