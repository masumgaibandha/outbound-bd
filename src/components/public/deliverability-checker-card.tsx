import Link from "next/link";

import { ArrowRightIcon, ShieldIcon } from "@/components/public/icons";
import { DELIVERABILITY_CHECKER_HREF } from "@/components/public/site-config";

/**
 * A small card pointing to the free deliverability checker: shown at the end
 * of every blog post and on the Email Deliverability service page.
 */
export function DeliverabilityCheckerCard({
  headingLevel = "h2",
  className = "",
}: {
  headingLevel?: "h2" | "h3";
  className?: string;
}) {
  const Heading = headingLevel;
  return (
    <aside
      aria-label="Free Email Deliverability Checker"
      data-testid="deliverability-checker-card"
      className={`border-hairline bg-surface flex flex-col gap-5 rounded-2xl border p-6 sm:flex-row sm:items-center md:p-7 ${className}`}
    >
      <span aria-hidden="true" className="bg-action/10 text-action grid size-12 shrink-0 place-items-center rounded-xl">
        <ShieldIcon width={22} height={22} />
      </span>
      <div className="flex-1">
        <p className="flex items-center gap-2">
          <span className="bg-action/10 text-action ring-action/25 rounded-full px-2 py-0.5 text-[0.625rem] leading-none font-semibold tracking-[0.08em] uppercase ring-1 ring-inset">
            Free tool
          </span>
        </p>
        <Heading className="font-heading text-ink mt-2 text-xl leading-snug font-bold tracking-tight">
          Is your domain ready to send?
        </Heading>
        <p className="text-ink-muted mt-1 text-sm leading-relaxed">
          Check SPF, DKIM, DMARC and MX free in 10 seconds. No signup.
        </p>
      </div>
      <Link
        href={DELIVERABILITY_CHECKER_HREF}
        className="text-action focus-visible:outline-action inline-flex shrink-0 items-center gap-1.5 rounded-sm text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        Check my domain
        <ArrowRightIcon width={16} height={16} aria-hidden="true" />
      </Link>
    </aside>
  );
}
