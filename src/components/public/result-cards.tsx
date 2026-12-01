import type { ReactNode } from "react";

import { RESULT_CARDS, VIEW_SCREENSHOT_LABEL, type ResultStat } from "@/components/public/result-cards-data";
import { ScreenshotButton } from "@/components/public/results-lightbox";

// Server components: the cards render to static HTML. Only the screenshot
// buttons and the (lazy-loaded) lightbox in results-lightbox.tsx hydrate.
// Shared by the homepage Results bento and /results; every card must sit
// inside a ResultsLightboxProvider whose items include its evidenceId.

const cardBase = "flex h-full flex-col rounded-2xl border border-on-dark/10 bg-on-dark/[0.04] p-6 md:p-8";
const muted = "text-on-dark-muted";
const screenshotButtonClass = "text-on-dark hover:text-action-dark";

export function ResultCardTag({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-xs font-semibold tracking-[0.14em] uppercase ${className}`}>{children}</p>;
}

function CardScreenshotButton({ evidenceId }: { evidenceId: string }) {
  return (
    <div className="mt-auto pt-6">
      <ScreenshotButton evidenceId={evidenceId} label={VIEW_SCREENSHOT_LABEL} className={screenshotButtonClass} />
    </div>
  );
}

/**
 * `wide` is for a card spanning two grid columns: from lg the headline
 * number sits beside the provider table instead of above it.
 */
export function InboxPlacementCard({ wide = false }: { wide?: boolean }) {
  const card = RESULT_CARDS.inboxPlacement;
  return (
    <article className={cardBase}>
      <div className={wide ? "lg:grid lg:grid-cols-[1fr_1.1fr] lg:gap-10" : undefined}>
        <div>
          <ResultCardTag className={muted}>{card.tag}</ResultCardTag>
          <p className="font-heading stat-num text-on-dark mt-5 text-6xl leading-none font-bold tracking-tight">
            {card.value}
          </p>
          <p className="text-on-dark mt-2 font-semibold">{card.label}</p>
          <p className={`${muted} mt-1 text-sm`}>{card.detail}</p>
        </div>

        <table className={`mt-6 w-full text-left text-sm ${wide ? "lg:mt-0" : ""}`}>
          <caption className="sr-only">Inbox placement by sender and recipient provider</caption>
          <thead>
            <tr className={`${muted} border-on-dark/10 border-b text-xs`}>
              <th scope="col" className="pb-2 font-medium">Sender → recipient</th>
              <th scope="col" className="pb-2 text-right font-medium">Inbox</th>
            </tr>
          </thead>
          <tbody>
            {card.rows.map((row) => (
              <tr key={`${row.sender}-${row.recipient}`} className="border-on-dark/10 text-on-dark border-b last:border-0">
                <td className="py-2">
                  {row.sender} → {row.recipient}
                </td>
                <td className="py-2 text-right font-semibold tabular-nums">{row.inbox}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <CardScreenshotButton evidenceId={card.evidenceId} />
    </article>
  );
}

function WarmupDonut({ inbox, total }: { inbox: number; total: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const filled = total === 0 ? 0 : (inbox / total) * circumference;
  return (
    <svg viewBox="0 0 100 100" className="size-32 shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="11" className="stroke-on-dark/10" />
      <circle
        cx="50"
        cy="50"
        r={radius}
        fill="none"
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray={`${filled} ${circumference}`}
        className="stroke-action-dark"
      />
    </svg>
  );
}

export function WarmupCard() {
  const card = RESULT_CARDS.warmup;
  return (
    <article className={cardBase}>
      <ResultCardTag className={muted}>{card.tag}</ResultCardTag>
      <div className="mt-6 flex items-center gap-6">
        <div className="relative">
          <WarmupDonut inbox={card.inbox} total={card.total} />
          <p className="font-heading stat-num text-on-dark absolute inset-0 grid place-items-center text-2xl font-bold">
            <span>
              {card.inbox}/{card.total}
            </span>
          </p>
        </div>
        <ul className="space-y-3 text-sm">
          <li className="text-on-dark flex items-center gap-2.5">
            <span aria-hidden="true" className="bg-action-dark size-2.5 rounded-full" />
            <span>
              <strong className="font-semibold">
                {card.inbox} of {card.total}
              </strong>{" "}
              in inbox
            </span>
          </li>
          <li className="text-on-dark flex items-center gap-2.5">
            <span aria-hidden="true" className="bg-on-dark/20 size-2.5 rounded-full" />
            <span>
              <strong className="font-semibold">{card.spam}</strong> in spam
            </span>
          </li>
        </ul>
      </div>
      <p className="text-on-dark mt-6 font-semibold">Warm-up emails, all landing in the inbox</p>
      <CardScreenshotButton evidenceId={card.evidenceId} />
    </article>
  );
}

/**
 * A card of big stat numbers. "stack" puts each stat on its own row at
 * the largest size; "compact" fits up to three side by side on small
 * screens and stacks them again from lg, where the card is narrow.
 */
export function StatsResultCard({
  tag,
  stats,
  evidenceId,
  layout = "stack",
}: {
  tag: string;
  stats: readonly ResultStat[];
  evidenceId: string;
  layout?: "stack" | "compact";
}) {
  const stack = layout === "stack";
  return (
    <article className={cardBase}>
      <ResultCardTag className={muted}>{tag}</ResultCardTag>
      <dl className={stack ? "mt-6 space-y-5" : "mt-6 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-5"}>
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col-reverse">
            <dt className={`${muted} mt-1 text-sm`}>{stat.label}</dt>
            <dd
              className={`font-heading stat-num text-on-dark leading-none font-bold tracking-tight ${
                stack ? "text-5xl" : "text-4xl"
              }`}
            >
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
      <CardScreenshotButton evidenceId={evidenceId} />
    </article>
  );
}
