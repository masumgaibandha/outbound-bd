"use client";

import { useActionState, useState } from "react";

import { changeStatusAction, type LeadActionResult } from "@/app/admin/(panel)/leads/actions";
import { STAGE_DOT_CLASSES } from "@/components/admin/leads/stage-badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { cx } from "@/components/admin/ui/cx";
import { FormMessage } from "@/components/admin/ui/form";
import { CheckIcon } from "@/components/admin/ui/icons";
import { STATUS_LABELS, STATUS_VALUES, isClosedStatus } from "@/lib/agency-admin/labels";
import type { InquiryStatus } from "@/lib/models/inquiry";

const initialState: LeadActionResult = { ok: true, message: "" };

const OPEN_STAGES = STATUS_VALUES.filter((status) => !isClosedStatus(status));

const CONFIRM_COPY: Record<"WON" | "LOST", { question: string; detail: string; button: string }> = {
  WON: {
    question: "Mark this lead Won?",
    detail: "It closes the lead. You can then convert it to a client.",
    button: "Mark as Won",
  },
  LOST: {
    question: "Mark this lead Lost?",
    detail: "It closes the lead and takes it off the open lists. You can reopen it later.",
    button: "Mark as Lost",
  },
};

/**
 * The lead's pipeline across the top of its page: the open stages as a
 * stepper (done ones ticked, the current one in ink), then the two
 * outcomes, Won and Lost. Clicking an open stage moves the lead there at
 * once; Won and Lost close the lead, so they ask first, in place. Every
 * change goes through `changeStatusAction`, the same action as before,
 * and lands in the timeline as a stage change.
 *
 * On a phone the stages scroll sideways inside their own strip.
 */
export function LeadStageStepper({ id, currentStatus }: { id: string; currentStatus: InquiryStatus }) {
  const [state, formAction, isPending] = useActionState(changeStatusAction.bind(null, id), initialState);
  const [confirming, setConfirming] = useState<"WON" | "LOST" | null>(null);
  const currentIndex = OPEN_STAGES.indexOf(currentStatus);
  const closed = isClosedStatus(currentStatus);

  return (
    <form
      action={formAction}
      onSubmit={() => setConfirming(null)}
      aria-label="Stage"
      className="mb-8 border-b border-hairline pb-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
        {/* relative: the sr-only "(done)" labels are absolutely positioned and would otherwise escape the strip and widen the page. */}
        <div className="relative -mx-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
          <ol className="flex min-w-max items-center">
            {OPEN_STAGES.map((status, index) => {
              const current = status === currentStatus;
              const done = closed ? currentStatus === "WON" : index < currentIndex;
              return (
                <li key={status} className="flex items-center">
                  {index > 0 ? (
                    <span
                      aria-hidden="true"
                      className={cx("mx-1.5 h-px w-4 sm:w-6", done || current ? "bg-ink" : "bg-hairline")}
                    />
                  ) : null}
                  <button
                    type="submit"
                    name="status"
                    value={status}
                    disabled={isPending || current}
                    aria-current={current ? "step" : undefined}
                    className={cx(
                      "inline-flex min-h-11 items-center gap-2 rounded-full px-2.5 text-sm whitespace-nowrap transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                      current
                        ? "bg-ink font-semibold text-on-dark disabled:opacity-100"
                        : done
                          ? "text-ink hover:bg-canvas-alt"
                          : "text-ink-muted hover:bg-canvas-alt hover:text-ink",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cx(
                        "flex size-5 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-semibold",
                        current ? "bg-canvas text-ink" : done ? "bg-ink text-on-dark" : "border border-hairline bg-surface",
                      )}
                    >
                      {done ? <CheckIcon className="size-3" strokeWidth={2.5} /> : index + 1}
                    </span>
                    {STATUS_LABELS[status]}
                    {done && !current ? <span className="sr-only"> (done)</span> : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="flex items-center gap-2 lg:ml-auto lg:border-l lg:border-hairline lg:pl-6">
          {(["WON", "LOST"] as const).map((outcome) => {
            const current = currentStatus === outcome;
            return (
              <button
                key={outcome}
                type="button"
                disabled={isPending || current}
                aria-current={current ? "step" : undefined}
                aria-expanded={confirming === outcome}
                onClick={() => setConfirming(outcome)}
                className={cx(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                  current
                    ? outcome === "WON"
                      ? "border-success bg-success font-semibold text-white disabled:opacity-100"
                      : "border-ink-muted bg-canvas-alt font-semibold text-ink disabled:opacity-100"
                    : "border-hairline bg-surface text-ink hover:border-ink-muted/40 hover:bg-canvas-alt",
                )}
              >
                <span aria-hidden="true" className={cx("size-2 rounded-full", STAGE_DOT_CLASSES[outcome])} />
                {STATUS_LABELS[outcome]}
              </button>
            );
          })}
        </div>
      </div>

      {confirming ? (
        <div
          role="group"
          aria-label={CONFIRM_COPY[confirming].question}
          className="mt-4 flex flex-col gap-3 border-l-2 border-ink pl-4 sm:flex-row sm:items-center"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{CONFIRM_COPY[confirming].question}</p>
            <p className="text-sm text-ink-muted">{CONFIRM_COPY[confirming].detail}</p>
          </div>
          <div className="flex items-center gap-2 sm:ml-auto">
            <button type="button" onClick={() => setConfirming(null)} className={adminButtonClass({ variant: "ghost" })}>
              Cancel
            </button>
            <button type="submit" name="status" value={confirming} disabled={isPending} className={adminButtonClass()}>
              {isPending ? "Saving…" : CONFIRM_COPY[confirming].button}
            </button>
          </div>
        </div>
      ) : null}

      <FormMessage ok={state.ok} message={state.message} className="mt-3 text-xs" />
    </form>
  );
}
