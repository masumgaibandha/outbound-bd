"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, useState, type MouseEvent, type ReactNode } from "react";

import { CAMPAIGN_RESULTS_EVIDENCE } from "@/components/public/case-studies-data";
import {
  campaignEvidence,
  type CampaignEvidenceItem,
} from "@/components/public/campaign-evidence-data";

// Loaded on first open only, so the dialog code never runs (or downloads)
// during the homepage's initial load and hydration.
const CampaignEvidenceLightbox = dynamic(
  () => import("@/components/public/campaign-evidence-lightbox").then((m) => m.CampaignEvidenceLightbox),
  { ssr: false },
);

function evidenceById(id: string): CampaignEvidenceItem {
  const item = campaignEvidence.find((entry) => entry.id === id);
  if (!item) throw new Error(`Missing campaign evidence item: ${id}`);
  return item;
}

/** Lightbox order matches the card order in the grid, so prev/next follows it. */
const LIGHTBOX_ITEMS: readonly CampaignEvidenceItem[] = [
  // The original screenshot behind the featured case-study card, shared
  // with the case-study page (see case-studies-data.ts).
  CAMPAIGN_RESULTS_EVIDENCE,
  evidenceById("inbox-placement-test-result2"),
  evidenceById("campaign-result-smartlead"),
  evidenceById("instantly-campaign-result-2"),
  evidenceById("instantly-2025-08-05"),
];

type OpenState = { index: number; trigger: HTMLElement | null };
type OpenFn = (index: number, trigger: HTMLElement) => void;

const OpenLightboxContext = createContext<OpenFn | null>(null);

/**
 * Small client island: the result cards themselves are server-rendered and
 * passed in as children; only this provider and the screenshot buttons
 * hydrate.
 */
export function ResultsLightboxProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<OpenState | null>(null);

  return (
    <OpenLightboxContext.Provider value={(index, trigger) => setOpen({ index, trigger })}>
      {children}
      {open ? (
        <CampaignEvidenceLightbox
          items={LIGHTBOX_ITEMS}
          activeIndex={open.index}
          onClose={() => setOpen(null)}
          onNavigate={(index) => setOpen((state) => (state ? { ...state, index } : state))}
          triggerElement={open.trigger}
        />
      ) : null}
    </OpenLightboxContext.Provider>
  );
}

export function ScreenshotButton({
  index,
  label,
  className = "",
}: {
  index: number;
  label: string;
  className?: string;
}) {
  const openLightbox = useContext(OpenLightboxContext);
  return (
    <button
      type="button"
      onClick={(event: MouseEvent<HTMLButtonElement>) => openLightbox?.(index, event.currentTarget)}
      className={`focus-visible:outline-action-dark inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium underline decoration-1 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${className}`}
    >
      {label}
    </button>
  );
}
