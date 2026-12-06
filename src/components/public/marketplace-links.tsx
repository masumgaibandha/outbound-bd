import Image from "next/image";

import { UPWORK_JOB_SUCCESS_LABEL } from "@/components/public/founder-stats";
import { ArrowUpRightIcon } from "@/components/public/icons";
import {
  EXTERNAL_LINK_PROPS,
  FIVERR_PROFILE_URL,
  UPWORK_PROFILE_URL,
} from "@/components/public/site-config";

export type Marketplace = "Upwork" | "Fiverr";

/** Light sections (canvas/surface) vs dark Ink sections. */
export type Surface = "light" | "dark";

type LogoFile = { src: string; width: number; height: number };

/**
 * Upwork / Fiverr logo files (public/logos/platforms/), one place for the
 * whole site. Black on light backgrounds, white on dark ones: no platform
 * green anywhere on the site.
 *
 * Upwork brand rule: the Upwork logo appears only in black or white, never
 * green, and never smaller than 18px tall. upwork-icon.svg is the black
 * version (black circle, white "up"); upwork-icon-white.svg is the same
 * file with the two colours swapped. The Fiverr black/white files are the
 * owner-supplied Fiverr icon with its green swapped for black or white.
 * The green originals were deleted; never add a green platform logo back.
 */
export const MARKETPLACE_LOGOS: Record<Marketplace, Record<"black" | "white", LogoFile>> = {
  Upwork: {
    black: { src: "/logos/platforms/upwork-icon.svg", width: 512, height: 512 },
    white: { src: "/logos/platforms/upwork-icon-white.svg", width: 512, height: 512 },
  },
  Fiverr: {
    black: { src: "/logos/platforms/fiverr-icon-black.svg", width: 508, height: 508 },
    white: { src: "/logos/platforms/fiverr-icon-white.svg", width: 508, height: 508 },
  },
};

/** Every platform logo renders at 18px tall: Upwork's minimum on screen. */
export const MARKETPLACE_LOGO_CLASS = "h-[18px] w-auto";

/** Small platform logo at a fixed visual height. Decorative unless `alt` is given. */
export function MarketplaceLogo({
  platform,
  tone,
  className = "",
  alt = "",
}: {
  platform: Marketplace;
  tone: "black" | "white";
  className?: string;
  alt?: string;
}) {
  const file = MARKETPLACE_LOGOS[platform][tone];
  return (
    <Image
      src={file.src}
      width={file.width}
      height={file.height}
      alt={alt}
      unoptimized
      className={`shrink-0 ${MARKETPLACE_LOGO_CLASS} ${className}`}
    />
  );
}

const BADGE_BASE =
  "group inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";

function BadgeContent({ label }: { label: string }) {
  return (
    <>
      {label}
      <ArrowUpRightIcon width={14} height={14} aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </>
  );
}

/**
 * "Top Rated on Upwork": a solid pill in OUR terracotta (Action Dark on
 * dark sections), white text and the white Upwork logo. Never Upwork green.
 */
export function UpworkTopRatedBadge({
  label = "Top Rated on Upwork",
  surface = "light",
}: {
  label?: string;
  surface?: Surface;
}) {
  const tone =
    surface === "dark"
      ? "bg-action-dark hover:bg-action focus-visible:outline-action-dark"
      : "bg-action hover:bg-action-hover focus-visible:outline-action";
  return (
    <a href={UPWORK_PROFILE_URL} {...EXTERNAL_LINK_PROPS} className={`${BADGE_BASE} ${tone} text-white`}>
      <MarketplaceLogo platform="Upwork" tone="white" />
      <BadgeContent label={label} />
    </a>
  );
}

/**
 * "100% Job Success": shown next to the Top Rated badge in the exact same
 * pill style (our terracotta, white text, white Upwork logo), linking to
 * the same profile so the figure is checkable. Never Upwork green.
 */
export function UpworkJobSuccessBadge({
  label = UPWORK_JOB_SUCCESS_LABEL,
  surface = "light",
}: {
  label?: string;
  surface?: Surface;
}) {
  return <UpworkTopRatedBadge label={label} surface={surface} />;
}

/**
 * Fiverr: an outline pill. Light sections: 1px Ink border, Ink text, black
 * logo; on hover it fills Ink with white text and the white logo. Dark
 * sections: the inverse (light border and white logo, filling light on
 * hover). Both logo files are rendered and swapped with CSS, so the hover
 * needs no JavaScript.
 */
export function FiverrBadge({ label = "Fiverr", surface = "light" }: { label?: string; surface?: Surface }) {
  const dark = surface === "dark";
  const tone = dark
    ? "border border-on-dark/50 text-on-dark hover:bg-on-dark hover:text-ink focus-visible:outline-action-dark"
    : "border border-ink text-ink hover:bg-ink hover:text-white focus-visible:outline-action";
  const [idle, hover] = dark ? (["white", "black"] as const) : (["black", "white"] as const);
  return (
    <a href={FIVERR_PROFILE_URL} {...EXTERNAL_LINK_PROPS} className={`${BADGE_BASE} ${tone}`}>
      <MarketplaceLogo platform="Fiverr" tone={idle} className="group-hover:hidden" />
      <MarketplaceLogo platform="Fiverr" tone={hover} className="hidden group-hover:block" />
      <BadgeContent label={label} />
    </a>
  );
}

/**
 * Links out to the founder's own public marketplace profile so the stats
 * next to it are independently checkable: a citation, not a partnership
 * or endorsement. Never pair this with earnings; see founder-stats.ts for
 * why that is excluded (Job Success is shown via UpworkJobSuccessBadge). Used on light sections only,
 * so the icon is the black logo.
 */
function MarketplaceProofLink({ platform, className = "" }: { platform: Marketplace; className?: string }) {
  return (
    <a
      href={platform === "Upwork" ? UPWORK_PROFILE_URL : FIVERR_PROFILE_URL}
      {...EXTERNAL_LINK_PROPS}
      className={`text-ink-muted hover:text-action focus-visible:outline-action inline-flex items-center gap-1.5 rounded-sm text-sm font-medium underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${className}`}
    >
      <MarketplaceLogo platform={platform} tone="black" className="mr-0.5" />
      View verified {platform} profile
      <ArrowUpRightIcon width={14} height={14} aria-hidden="true" className="shrink-0" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function UpworkProofLink({ className }: { className?: string }) {
  return <MarketplaceProofLink platform="Upwork" className={className} />;
}

export function FiverrProofLink({ className }: { className?: string }) {
  return <MarketplaceProofLink platform="Fiverr" className={className} />;
}

/** The Upwork and Fiverr proof links side by side, wrapping on narrow screens. */
export function MarketplaceProofLinks() {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <UpworkProofLink />
      <FiverrProofLink />
    </div>
  );
}
