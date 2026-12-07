import Link from "next/link";
import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";
import { ArrowLeftIcon } from "@/components/admin/ui/icons";

/**
 * Page scaffolding for `/admin`: the content column, the page header, and
 * the card surface every section sits on.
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

export function PageHeader({
  title,
  description,
  back,
  actions,
  meta,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
  /** Small line under the title, e.g. a status badge or timestamp. */
  meta?: ReactNode;
}) {
  return (
    <header className="mb-6 lg:mb-8">
      {back ? (
        <Link
          href={back.href}
          className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-action"
        >
          <ArrowLeftIcon className="size-4" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight text-ink sm:text-3xl">{title}</h1>
          {meta ? <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-muted">{meta}</div> : null}
          {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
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
      className={cx("rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(26,24,21,0.04)]", className)}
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
        <h2 id={id} className="font-sans text-sm font-semibold text-ink">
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
