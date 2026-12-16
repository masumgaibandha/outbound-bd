import { ColumnChart } from "@/components/admin/charts";
import { formatCents } from "@/lib/agency-admin/money";

/**
 * Collected revenue per month: a single-series `ColumnChart` in Ink, the
 * latest and the best month labelled directly, with a table view. Six flat
 * $0 bars say nothing, so an empty half-year gets a short line instead.
 */
const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const MONTH_YEAR_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

function monthDate(key: string): Date {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1));
}

export function RevenueChart({ series }: { series: { month: string; collectedCents: number }[] }) {
  return (
    <ColumnChart
      caption="Collected revenue by month"
      heightClass="h-44"
      data={series.map((row) => ({
        key: row.month,
        axisLabel: MONTH_FORMAT.format(monthDate(row.month)),
        label: MONTH_YEAR_FORMAT.format(monthDate(row.month)),
        value: row.collectedCents,
        display: formatCents(row.collectedCents),
      }))}
      empty={
        <div className="flex h-44 flex-col items-center justify-center border-y border-dashed border-hairline px-6 text-center">
          <p className="font-heading text-lg text-ink">No payments collected in the last 6 months.</p>
          <p className="mt-1 text-xs text-ink-muted">Each payment you record shows up here by month.</p>
        </div>
      }
    />
  );
}
