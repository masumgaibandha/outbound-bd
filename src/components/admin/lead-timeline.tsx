import Link from "next/link";
import type { ReactNode } from "react";

import { CHANNEL_LABELS, SOURCE_LABELS, STATUS_LABELS } from "@/lib/agency-admin/labels";
import type { LeadActivityView } from "@/lib/agency-admin/lead-activity-repository";
import { formatDhakaDateOnly, formatDhakaDateTime } from "@/lib/agency-admin/format-date";
import { MACHINE_DETAIL_KEYS } from "@/lib/mailbox-order/summary";
import type { InquirySource, LeadChannel } from "@/lib/models/inquiry";

/**
 * A lead's history, newest first: every stored activity, then the lead's
 * creation (drawn from the lead itself, which is always the oldest event).
 */
const FIELD_LABELS: Record<string, string> = {
  name: "name",
  email: "email",
  company: "company",
  website: "website",
  channel: "channel",
  service: "service",
  targetMarket: "target market",
  monthlyOutreachVolume: "outreach volume",
  budgetRange: "budget",
  currentOutreachSetup: "current setup",
  goals: "goals",
  need: "need",
  activeClients: "active clients",
  teamSize: "team size",
  privacyConsent: "privacy consent",
  tool: "tool",
  domain: "domain",
  marketingConsent: "marketing consent",
};

function describe(entry: LeadActivityView): { title: ReactNode; body?: ReactNode } {
  switch (entry.type) {
    case "status":
      return {
        title: entry.fromStatus ? (
          <>
            Moved from <strong className="font-medium">{STATUS_LABELS[entry.fromStatus] ?? entry.fromStatus}</strong> to{" "}
            <strong className="font-medium">{entry.toStatus ? (STATUS_LABELS[entry.toStatus] ?? entry.toStatus) : ""}</strong>
          </>
        ) : (
          <>
            Stage set to <strong className="font-medium">{entry.toStatus ? STATUS_LABELS[entry.toStatus] : ""}</strong>
          </>
        ),
      };
    case "note":
      return {
        title: "Note",
        body: <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink">{entry.text}</p>,
      };
    case "follow-up":
      return {
        title: entry.followUpAt ? (
          <>
            Follow-up set for <strong className="font-medium">{formatDhakaDateOnly(entry.followUpAt)}</strong>
          </>
        ) : (
          "Follow-up cleared"
        ),
      };
    case "updated":
      return {
        title: `Edited ${(entry.changedFields ?? []).map((field) => FIELD_LABELS[field] ?? field).join(", ") || "details"}`,
      };
    case "form-resubmitted": {
      const form = entry.details?.source as InquirySource | undefined;
      const lines = Object.entries(entry.details ?? {}).filter(([key]) => key !== "source");
      const filled = (entry.changedFields ?? []).map((field) => FIELD_LABELS[field] ?? field);
      return {
        title: <>Submitted the {form ? (SOURCE_LABELS[form] ?? form).toLowerCase() : "website form"}</>,
        body:
          lines.length > 0 || filled.length > 0 ? (
            <div className="flex flex-col gap-2">
              {lines.length > 0 ? (
                <dl className="grid gap-1 text-sm">
                  {lines.map(([key, value]) => (
                    <div key={key} className="flex gap-2">
                      <dt className="shrink-0 text-ink-muted">{key}:</dt>
                      <dd className="min-w-0 break-words text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {filled.length > 0 ? (
                <p className="text-xs text-ink-muted">Added to the lead, which had no {filled.join(", ")} yet.</p>
              ) : null}
            </div>
          ) : undefined,
      };
    }
    case "waitlist-joined": {
      const filled = (entry.changedFields ?? []).map((field) => FIELD_LABELS[field] ?? field);
      return {
        title: "Joined the sending workspace waitlist",
        body: (
          <div className="flex flex-col gap-2">
            <DetailLines details={entry.details} />
            {filled.length > 0 ? (
              <p className="text-xs text-ink-muted">Added to the lead, which had no {filled.join(", ")} yet.</p>
            ) : null}
          </div>
        ),
      };
    }
    case "tool-report":
      return {
        title: <>Requested the {entry.details?.Tool ?? "free tool"} report</>,
        body: <DetailLines details={entry.details} skip={["Tool"]} />,
      };
    case "mailbox-order": {
      const filled = (entry.changedFields ?? []).map((field) => FIELD_LABELS[field] ?? field);
      return {
        title: (
          <>
            Requested an inbox order
            {entry.details?.Reference ? <strong className="font-medium"> {entry.details.Reference}</strong> : null}
          </>
        ),
        body: (
          <div className="flex flex-col gap-2">
            <OrderSummaryTable details={entry.details} />
            {filled.length > 0 ? (
              <p className="text-xs text-ink-muted">Added to the lead, which had no {filled.join(", ")} yet.</p>
            ) : null}
          </div>
        ),
      };
    }
    case "converted":
      return {
        title: (
          <>
            Converted to a client
            {entry.details?.clientId ? (
              <>
                {" · "}
                <Link href={`/admin/clients/${entry.details.clientId}`} className="text-action hover:underline">
                  Open client
                </Link>
              </>
            ) : null}
          </>
        ),
      };
    default:
      return { title: entry.type };
  }
}

/** An inbox order's details as a two-column table, minus the reference (in the title) and the raw cents fields. */
function OrderSummaryTable({ details }: { details?: Record<string, string> }) {
  const rows = Object.entries(details ?? {}).filter(
    ([key, value]) => key !== "Reference" && !MACHINE_DETAIL_KEYS.includes(key) && value,
  );
  if (rows.length === 0) return null;
  return (
    <table className="w-full text-sm" data-testid="mailbox-order-summary">
      <caption className="sr-only">Inbox order {details?.Reference ?? ""}</caption>
      <tbody>
        {rows.map(([key, value]) => (
          <tr key={key} className="border-b border-hairline last:border-b-0">
            <th scope="row" className="py-1.5 pr-4 text-left align-top font-normal text-ink-muted sm:whitespace-nowrap">
              {key}
            </th>
            <td className="py-1.5 whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Small key: value list for an activity's details. */
function DetailLines({ details, skip = [] }: { details?: Record<string, string>; skip?: string[] }) {
  const lines = Object.entries(details ?? {}).filter(([key, value]) => !skip.includes(key) && value);
  if (lines.length === 0) return null;
  return (
    <dl className="grid gap-1 text-sm">
      {lines.map(([key, value]) => (
        <div key={key} className="flex gap-2">
          <dt className="shrink-0 text-ink-muted">{key}:</dt>
          <dd className="min-w-0 break-words text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function LeadTimeline({
  activities,
  createdAt,
  source,
  channel,
}: {
  activities: LeadActivityView[];
  createdAt: Date;
  source: InquirySource;
  channel: LeadChannel;
}) {
  return (
    <ol className="relative flex flex-col gap-5 before:absolute before:top-2 before:bottom-2 before:left-[0.4375rem] before:w-px before:bg-hairline">
      {activities.map((entry) => {
        const { title, body } = describe(entry);
        return (
          <li key={entry.id} className="relative pl-7">
            <span
              className={`absolute top-1.5 left-0 size-3.5 rounded-full border-2 border-surface ${
                entry.type === "note" ? "bg-accent-ink" : entry.type === "converted" ? "bg-success" : "bg-action"
              }`}
              aria-hidden="true"
            />
            <p className="text-sm text-ink">{title}</p>
            {body ? <div className="mt-2 rounded-lg bg-canvas px-3 py-2.5">{body}</div> : null}
            <p className="mt-1 text-xs text-ink-muted">
              {formatDhakaDateTime(entry.createdAt)} · {entry.actor}
            </p>
          </li>
        );
      })}
      <li className="relative pl-7">
        <span className="absolute top-1.5 left-0 size-3.5 rounded-full border-2 border-surface bg-ink" aria-hidden="true" />
        <p className="text-sm text-ink">
          Lead created · {SOURCE_LABELS[source] ?? source}
          {channel !== "website-form" ? ` · ${CHANNEL_LABELS[channel] ?? channel}` : ""}
        </p>
        <p className="mt-1 text-xs text-ink-muted">{formatDhakaDateTime(createdAt)}</p>
      </li>
    </ol>
  );
}
