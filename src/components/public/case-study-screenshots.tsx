"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState, type MouseEvent } from "react";

import type { CampaignEvidenceItem } from "@/components/public/campaign-evidence-data";
import { ExpandIcon } from "@/components/public/icons";

// Loaded on first open only, same as the homepage Results lightbox.
const CampaignEvidenceLightbox = dynamic(
  () => import("@/components/public/campaign-evidence-lightbox").then((m) => m.CampaignEvidenceLightbox),
  { ssr: false },
);

type CaseStudyScreenshotsProps = {
  items: readonly { evidence: CampaignEvidenceItem; title: string }[];
  viewLabel: string;
};

type OpenState = { index: number; trigger: HTMLElement } | null;

/**
 * The original platform screenshots under the case-study result cards, on
 * the dark Results band. "View full screenshot" opens the shared evidence
 * lightbox; clicking the image itself does the same for pointer users.
 */
export function CaseStudyScreenshots({ items, viewLabel }: CaseStudyScreenshotsProps) {
  const [open, setOpen] = useState<OpenState>(null);
  const evidence = items.map((item) => item.evidence);

  function openAt(index: number) {
    return (event: MouseEvent<HTMLButtonElement>) => setOpen({ index, trigger: event.currentTarget });
  }

  return (
    <>
      <ul className="grid gap-5 lg:grid-cols-2">
        {items.map((item, index) => (
          <li key={item.evidence.id} data-reveal>
            <figure className="border-on-dark/10 bg-on-dark/[0.04] flex h-full flex-col rounded-2xl border p-4 md:p-5">
              <div className="relative overflow-hidden rounded-lg bg-white">
                <Image
                  src={item.evidence.src}
                  alt={item.evidence.alt}
                  sizes="(min-width: 1024px) 34rem, 100vw"
                  className="h-auto w-full"
                />
                {/* Pointer shortcut only, hidden from assistive tech; the
                    labelled button in the caption is the accessible control. */}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={openAt(index)}
                  className="bg-ink/0 hover:bg-ink/35 absolute inset-0 flex cursor-zoom-in items-center justify-center opacity-0 transition-[background-color,opacity] duration-200 hover:opacity-100 motion-reduce:transition-none"
                >
                  <span className="bg-surface text-ink inline-flex size-11 items-center justify-center rounded-full shadow-md">
                    <ExpandIcon width={20} height={20} />
                  </span>
                </button>
              </div>
              <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
                <span className="text-on-dark text-sm font-semibold">{item.title}</span>
                <button
                  type="button"
                  onClick={openAt(index)}
                  className="text-on-dark hover:text-action-dark focus-visible:outline-action-dark inline-flex items-center gap-1.5 rounded-sm text-sm font-medium underline decoration-1 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <ExpandIcon width={15} height={15} aria-hidden="true" />
                  {viewLabel}
                  <span className="sr-only">: {item.title}</span>
                </button>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>

      {open ? (
        <CampaignEvidenceLightbox
          items={evidence}
          activeIndex={open.index}
          triggerElement={open.trigger}
          onClose={() => setOpen(null)}
          onNavigate={(index) => setOpen((state) => (state ? { ...state, index } : state))}
        />
      ) : null}
    </>
  );
}
