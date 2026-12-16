import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";

export { PageHeader } from "@/components/admin/ui/page-header";

/**
 * Page scaffolding for `/admin`: the content column, the page header
 * (`page-header.tsx`), and the plain surface a form or detail block sits
 * on. "The operator's desk": paper and ink, hairline rules, no shadows.
 */

const WIDTHS = {
  narrow: "max-w-3xl",
  default: "max-w-6xl",
  wide: "max-w-[96rem]",
} as const;

export function AdminPage({
  children,
  width = "default",
}: {
  children: ReactNode;
  width?: keyof typeof WIDTHS;
}) {
  return <main className={cx("mx-auto w-full px-4 py-6 sm:px-6 lg:px-10 lg:py-10", WIDTHS[width])}>{children}</main>;
}

export function Card({
  children,
  className,
  as: Tag = "section",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article" | "aside";
  id?: string;
  "aria-labelledby"?: string;
}) {
  return (
    <Tag
      className={cx("rounded-lg border border-hairline bg-surface", className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Card title row. `title` renders as an h2 in the sans face: card titles are labels, not display type. */
export function CardHeader({
  title,
  description,
  actions,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline px-5 py-4">
      <div className="min-w-0">
        <h2 id={id} className="font-sans text-[0.7rem] font-semibold tracking-[0.16em] text-ink uppercase">
          {title}
        </h2>
        {description ? <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function CardBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("px-5 py-4", className)}>{children}</div>;
}

/** A definition-list row for detail pages: small label over its value. */
export function DetailItem({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-sm break-words text-ink">{children}</dd>
    </div>
  );
}

/** Label/value pairs; two columns from `sm` up unless `columns={1}` (narrow cards, long values like emails). */
export function DetailList({
  children,
  className,
  columns = 2,
}: {
  children: ReactNode;
  className?: string;
  columns?: 1 | 2;
}) {
  return (
    <dl className={cx("grid grid-cols-1 gap-x-6 gap-y-4", columns === 2 && "sm:grid-cols-2", className)}>{children}</dl>
  );
}
