"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, useState, type MouseEvent, type ReactNode } from "react";

import type { CampaignEvidenceItem } from "@/components/public/campaign-evidence-data";

// Loaded on first open only, so the dialog code never runs (or downloads)
// during the page's initial load and hydration.
const CampaignEvidenceLightbox = dynamic(
  () => import("@/components/public/campaign-evidence-lightbox").then((m) => m.CampaignEvidenceLightbox),
  { ssr: false },
);

type OpenState = { index: number; trigger: HTMLElement | null };
type LightboxContextValue = {
  items: readonly CampaignEvidenceItem[];
  open: (index: number, trigger: HTMLElement) => void;
};

const LightboxContext = createContext<LightboxContextValue | null>(null);

/**
 * Small client island shared by the homepage Results bento and /results:
 * the result cards themselves are server-rendered and passed in as
 * children; only this provider and the screenshot buttons hydrate.
 * `items` is the lightbox order, which should match the card order on the
 * page so prev/next follows it.
 */
export function ResultsLightboxProvider({
  items,
  children,
}: {
  items: readonly CampaignEvidenceItem[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState<OpenState | null>(null);

  return (
    <LightboxContext.Provider value={{ items, open: (index, trigger) => setOpen({ index, trigger }) }}>
      {children}
      {open ? (
        <CampaignEvidenceLightbox
          items={items}
          activeIndex={open.index}
          onClose={() => setOpen(null)}
          onNavigate={(index) => setOpen((state) => (state ? { ...state, index } : state))}
          triggerElement={open.trigger}
        />
      ) : null}
    </LightboxContext.Provider>
  );
}

/** Opens the provider's lightbox on the evidence item with this id. */
export function ScreenshotButton({
  evidenceId,
  label,
  className = "",
}: {
  evidenceId: string;
  label: string;
  className?: string;
}) {
  const lightbox = useContext(LightboxContext);
  const index = lightbox ? lightbox.items.findIndex((item) => item.id === evidenceId) : -1;
  return (
    <button
      type="button"
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (lightbox && index >= 0) lightbox.open(index, event.currentTarget);
      }}
      className={`focus-visible:outline-action-dark inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium underline decoration-1 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${className}`}
    >
      {label}
    </button>
  );
}
