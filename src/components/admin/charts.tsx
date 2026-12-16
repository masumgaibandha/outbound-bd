import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The admin's two chart forms, both single-series and one hue (Ink), so
 * colour never has to carry identity and terracotta stays free for the
 * primary action and anything overdue:
 *
 * - `ColumnChart`: a value over time (days, months). Bars sit on one
 *   baseline with 4px rounded tops; only the latest and the highest bar
 *   carry a number. Every bar has a native tooltip, and "Show as table"
 *   lists every value for screen readers and exact reading.
 * - `BarList`: a value per category (stage, channel), length on a shared
 *   scale with the number written beside each bar. Rows can link to the
 *   list they count.
 *
 * Neither ever draws an all-zero chart: the caller's empty state shows
 * instead.
 */

export interface ColumnDatum {
  key: string;
  /** Under the bar, e.g. "Mon" or "Sep". */
  axisLabel: string;
  /** The tooltip and table row label, e.g. "Monday, December 14". */
  label: string;
  value: number;
  /** How the value is written, e.g. "$1,500.00". */
  display: string;
}

export function ColumnChart({
  data,
  caption,
  empty,
  heightClass = "h-36",
}: {
  data: ColumnDatum[];
  caption: string;
  empty: ReactNode;
  heightClass?: string;
}) {
  const max = Math.max(0, ...data.map((datum) => datum.value));
  if (max === 0) return <>{empty}</>;

  const latest = data.at(-1)?.key;
  const highest = data.find((datum) => datum.value === max)?.key;

  return (
    <figure className="m-0">
      <div className={`flex ${heightClass} items-end gap-1.5 border-b border-ink/40 sm:gap-2`} aria-hidden="true">
        {data.map((datum) => {
          const height = datum.value > 0 ? Math.max((datum.value / max) * 100, 3) : 0;
          const labelled = datum.key === latest || datum.key === highest;
          return (
            <div
              key={datum.key}
              className="group flex h-full min-w-0 flex-1 flex-col justify-end"
              title={`${datum.label}: ${datum.display}`}
            >
              {labelled ? (
                <span className="mb-1 truncate text-center text-[0.7rem] font-medium text-ink tabular-nums">
                  {datum.display}
                </span>
              ) : null}
              <div
                className={
                  datum.key === latest
                    ? "rounded-t bg-ink transition-colors group-hover:bg-ink/80"
                    : "rounded-t bg-ink/30 transition-colors group-hover:bg-ink/55"
                }
                style={{ height: `${height}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5 sm:gap-2" aria-hidden="true">
        {data.map((datum) => (
          <span key={datum.key} className="min-w-0 flex-1 truncate text-center text-[0.7rem] text-ink-muted">
            {datum.axisLabel}
          </span>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-medium text-ink-muted hover:text-ink">Show as table</summary>
        <table className="mt-2 w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <tbody className="divide-y divide-hairline">
            {data.map((datum) => (
              <tr key={datum.key}>
                <th scope="row" className="py-1.5 text-left font-normal text-ink-muted">
                  {datum.label}
                </th>
                <td className="py-1.5 text-right font-medium tabular-nums">{datum.display}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  href?: string;
  /** A closed or secondary category (Lost, say): drawn lighter. */
  muted?: boolean;
}

export function BarList({ data, caption }: { data: BarDatum[]; caption: string }) {
  const max = Math.max(1, ...data.map((datum) => datum.value));
  return (
    <ul aria-label={caption} className="flex flex-col">
      {data.map((datum) => {
        const row = (
          <>
            <span className="truncate text-sm text-ink">{datum.label}</span>
            <span className="h-2 overflow-hidden rounded-full bg-canvas-alt" aria-hidden="true">
              <span
                className={`block h-full rounded-full ${datum.muted ? "bg-ink/25" : "bg-ink"}`}
                style={{ width: `${(datum.value / max) * 100}%` }}
              />
            </span>
            <span className="text-right text-sm font-semibold text-ink tabular-nums">{datum.value}</span>
          </>
        );
        const rowClass = "grid min-h-9 grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 border-b border-hairline px-1 last:border-b-0";
        return (
          <li key={datum.key}>
            {datum.href ? (
              <Link href={datum.href} className={`${rowClass} transition-colors hover:bg-canvas-alt`}>
                {row}
              </Link>
            ) : (
              <div className={rowClass}>{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
