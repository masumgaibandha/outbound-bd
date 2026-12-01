export type Stat = { readonly value: string; readonly label: string };

// Thin dividers between the stats: a 2x2 grid on phones, one row from lg.
const STAT_DIVIDERS = [
  "",
  "border-l",
  "border-t lg:border-t-0 lg:border-l",
  "border-l border-t lg:border-t-0",
] as const;

/**
 * The big-number stats strip shared by the homepage hero and the founder
 * page: hairline rules above and below, four stats in a 2x2 grid on phones
 * and one row from lg. Every value must come from a traceable source
 * (founder-stats.ts or an evidence screenshot, see home-copy.ts), never
 * typed inline at the call site.
 */
export function StatsStrip({ stats, className = "" }: { stats: readonly Stat[]; className?: string }) {
  return (
    <dl className={`border-hairline grid grid-cols-2 border-y lg:grid-cols-4 ${className}`}>
      {stats.map((stat, index) => (
        // dt (label) first for correct dl semantics; flex-col-reverse
        // shows the big number above it.
        <div
          key={stat.label}
          className={`border-hairline flex flex-col-reverse justify-end px-4 py-6 sm:px-6 md:py-8 lg:px-8 ${STAT_DIVIDERS[index] ?? ""}`}
        >
          <dt className="text-ink-muted mt-2 text-sm">{stat.label}</dt>
          <dd className="font-heading stat-num text-ink text-3xl leading-none font-bold tracking-tight sm:text-4xl lg:text-5xl">
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
