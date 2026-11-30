"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, useState, type MouseEvent, type ReactNode } from "react";

import campaignResultsClean from "../../../public/case-studies/campaign_results_clean.png";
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

/**
 * The original screenshot behind the featured case-study card. The file
 * lives in public/case-studies/ (shared with the upcoming case-study page);
 * it is statically imported here because CampaignEvidenceItem expects
 * StaticImageData, like every other evidence screenshot.
 */
const CASE_STUDY_EVIDENCE: CampaignEvidenceItem = {
  id: "case-study-us-sporting-goods",
  src: campaignResultsClean,
  alt: "Instantly campaign report for Oct 16 to Nov 27 showing 4.8K sequences started, 12.6K emails sent, a 2.4% reply rate from 115 replies, and 42 opportunities",
  platform: "Instantly",
  category: "campaign-performance",
  caption:
    "US sporting goods brand: 4.8K coaches reached between Oct 16 and Nov 27, 115 replies (2.4% reply rate), and 42 leads marked as interested.",
};

function evidenceById(id: string): CampaignEvidenceItem {
  const item = campaignEvidence.find((entry) => entry.id === id);
  if (!item) throw new Error(`Missing campaign evidence item: ${id}`);
  return item;
}

/** Lightbox order matches the card order in the grid, so prev/next follows it. */
const LIGHTBOX_ITEMS: readonly CampaignEvidenceItem[] = [
  CASE_STUDY_EVIDENCE,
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
