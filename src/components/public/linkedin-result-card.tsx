import type { ReactNode } from "react";

import { US_SPORTING_GOODS_CASE_STUDY } from "@/components/public/case-studies-data";
import { ResultCardTag } from "@/components/public/result-cards";

// The LinkedIn funnel card from the US sporting goods case study, shared by
// that case study page and /services/linkedin-outreach. For a dark Ink band.

/** One LinkedIn funnel row: a bar sized relative to the connection requests sent. */
function FunnelRow({ value, label, of }: { value: number; label: ReactNode; of: number }) {
  const width = `${Math.max((value / of) * 100, 2)}%`;
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-3">
      <dt className="text-on-dark-muted text-sm">{label}</dt>
      <dd className="font-heading stat-num text-on-dark text-3xl leading-none font-bold tracking-tight">
        {value.toLocaleString("en-US")}
      </dd>
      <dd aria-hidden="true" className="bg-on-dark/10 col-span-2 mt-2.5 h-2 overflow-hidden rounded-full">
        <div className="bg-action-dark h-full rounded-full" style={{ width }} />
      </dd>
    </div>
  );
}

export function LinkedInResultCard() {
  const linkedin = US_SPORTING_GOODS_CASE_STUDY.results.linkedin;
  return (
    <article className="border-on-dark/10 bg-on-dark/[0.04] flex h-full flex-col rounded-2xl border p-6 md:p-8">
      <ResultCardTag className="text-on-dark-muted">{linkedin.tag}</ResultCardTag>
      <p className="text-on-dark-muted mt-1.5 text-sm">{linkedin.period}</p>
      <dl className="mt-7 space-y-6">
        <FunnelRow value={linkedin.requests} of={linkedin.requests} label="Connection requests" />
        <FunnelRow
          value={linkedin.accepted}
          of={linkedin.requests}
          label={
            <>
              Accepted <span className="text-on-dark font-semibold">({linkedin.acceptedRate})</span>
            </>
          }
        />
        <FunnelRow value={linkedin.leads} of={linkedin.requests} label="Leads" />
      </dl>
    </article>
  );
}
