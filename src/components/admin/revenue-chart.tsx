import { formatCents } from "@/lib/agency-admin/money";

/**
 * Collected revenue per month as a single-series column chart. One hue
 * (terracotta), bars anchored to a shared baseline with rounded tops, the
 * latest month and the best month labelled directly. Every bar has a native
 * tooltip, and the figures are also listed in a table below for screen
 * readers and anyone who wants exact numbers.
 */
const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const MONTH_YEAR_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

function monthDate(key: string): Date {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1));
}

export function RevenueChart({ series }: { series: { month: string; collectedCents: number }[] }) {
  const max = Math.max(0, ...series.map((row) => row.collectedCents));
  const bestMonth = max > 0 ? series.find((row) => row.collectedCents === max)?.month : undefined;
  const latestMonth = series.at(-1)?.month;

  // Six flat $0 bars say nothing; a short line says it plainly.
  if (max === 0) {
    return (
      <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-dashed border-hairline px-6 text-center">
        <p className="text-sm font-medium text-ink">No payments collected in the last 6 months.</p>
        <p className="mt-1 text-xs text-ink-muted">Each payment you record shows up here by month.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex h-44 items-end gap-2 border-b border-hairline sm:gap-3" aria-hidden="true">
        {series.map((row) => {
          const heightPercent = max > 0 ? Math.max((row.collectedCents / max) * 100, row.collectedCents > 0 ? 3 : 0) : 0;
          const labelled = row.month === latestMonth || row.month === bestMonth;
          const fullLabel = `${MONTH_YEAR_FORMAT.format(monthDate(row.month))}: ${formatCents(row.collectedCents)}`;
          return (
            <div key={row.month} className="group flex h-full min-w-0 flex-1 flex-col justify-end" title={fullLabel}>
              {labelled ? (
                <span className="mb-1 truncate text-center text-[0.7rem] font-medium text-ink tabular-nums">
                  {formatCents(row.collectedCents)}
                </span>
              ) : null}
              <div
                className={
                  row.month === latestMonth
                    ? "rounded-t bg-action transition-colors group-hover:bg-action-hover"
                    : "rounded-t bg-action/45 transition-colors group-hover:bg-action/70"
                }
                style={{ height: `${heightPercent}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3" aria-hidden="true">
        {series.map((row) => (
          <span key={row.month} className="min-w-0 flex-1 text-center text-xs text-ink-muted">
            {MONTH_FORMAT.format(monthDate(row.month))}
          </span>
        ))}
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-xs font-medium text-ink-muted hover:text-action">Show as table</summary>
        <table className="mt-2 w-full text-sm">
          <caption className="sr-only">Collected revenue by month</caption>
          <tbody className="divide-y divide-hairline">
            {series.map((row) => (
              <tr key={row.month}>
                <th scope="row" className="py-1.5 text-left font-normal text-ink-muted">
                  {row.month}
                </th>
                <td className="py-1.5 text-right font-medium tabular-nums">{formatCents(row.collectedCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
