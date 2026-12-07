import Image from "next/image";
import type { CSSProperties } from "react";

import { HOME_PROOF_BAR } from "@/components/public/home-copy";
import { FiverrBadge, UpworkJobSuccessBadge, UpworkTopRatedBadge } from "@/components/public/marketplace-links";
import {
  type FounderStatsContent,
  fiverrBadgeLabel,
  upworkJobSuccessLabel,
  upworkStatusLabel,
} from "@/lib/site-content/founder-stats";

type Tool = (typeof HOME_PROOF_BAR.tools)[number];

/**
 * One tool, treated identically to every other: Ink at 60% opacity and the
 * same visual height. Logos show their single-colour Ink version (`mono`)
 * and cross-fade to their original colours on hover; a tool with no usable
 * official file is a text wordmark in the same Ink at the same opacity.
 *
 * The colour version is a CSS background image set only under :hover, so
 * the browser fetches it on first hover instead of during page load (as a
 * second hidden <img> it cost ~280ms of main-thread time on mobile).
 */
function ToolMark({ tool, decorative }: { tool: Tool; decorative: boolean }) {
  if (!tool.logo) {
    return (
      <span className="text-ink text-xl leading-none font-semibold tracking-tight whitespace-nowrap opacity-60 transition-opacity duration-300 hover:opacity-100">
        {tool.name}
      </span>
    );
  }
  const shared = "col-start-1 row-start-1 h-6 transition-opacity duration-300";
  return (
    <span className="group/tool inline-grid">
      <Image
        src={tool.logo.mono}
        width={tool.logo.width}
        height={tool.logo.height}
        alt={decorative ? "" : tool.name}
        unoptimized
        className={`${shared} w-auto opacity-60 group-hover/tool:opacity-0`}
      />
      <span
        aria-hidden="true"
        style={{ "--logo-colour": `url(${tool.logo.src})` } as CSSProperties}
        className={`${shared} bg-contain bg-center bg-no-repeat opacity-0 group-hover/tool:opacity-100 group-hover/tool:[background-image:var(--logo-colour)]`}
      />
    </span>
  );
}

function ToolList({ copy }: { copy: boolean }) {
  return (
    <ul
      // The second copy only exists to make the loop seamless; screen
      // readers and reduced-motion visitors get the first list alone.
      aria-hidden={copy || undefined}
      className={`flex shrink-0 items-center gap-14 pr-14 motion-reduce:shrink motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-x-10 motion-reduce:gap-y-5 motion-reduce:pr-0 ${copy ? "motion-reduce:hidden" : ""}`}
    >
      {HOME_PROOF_BAR.tools.map((tool) => (
        <li key={tool.name} className="flex items-center">
          <ToolMark tool={tool} decorative={copy} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Proof bar directly under the hero, three centered rows on every screen
 * size: the label, the tool logos at full container width, then the
 * marketplace badges. Only the logos scroll, as a slow CSS-only marquee
 * (no JavaScript) that pauses on hover. With prefers-reduced-motion it
 * becomes a static, wrapped row. The founder page reuses it with
 * `showBadges={false}`, since it links the marketplace profiles elsewhere.
 */
/** The marketplace badges need the founder stats; without badges they are not used. */
type ProofBarProps = { showBadges?: true; stats: FounderStatsContent } | { showBadges: false; stats?: never };

export function ProofBarSection(props: ProofBarProps) {
  const stats = props.showBadges === false ? null : props.stats;
  return (
    <section
      id="tools"
      aria-labelledby="tools-heading"
      className="border-hairline bg-surface border-y py-10 md:py-12"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-7 px-6 md:px-10">
        {/* A <p>, not a heading: globals.css styles h1-h4 in the serif face
            unlayered, which no utility class can override. It still names
            the section through aria-labelledby. */}
        <p
          id="tools-heading"
          className="text-ink-muted text-center text-xs font-semibold tracking-[0.18em] uppercase"
        >
          {HOME_PROOF_BAR.label}
        </p>

        <div className="relative w-full overflow-hidden py-2">
          <div className="animate-tools-marquee flex w-max hover:[animation-play-state:paused] motion-reduce:w-auto motion-reduce:animate-none">
            <ToolList copy={false} />
            <ToolList copy />
          </div>
          {/* Soft edges: gradients in the section colour over the ends. Cheaper
              than a CSS mask on the moving row (~140ms less main-thread time
              on mobile), and identical on this solid background. */}
          <div
            aria-hidden="true"
            className="from-surface pointer-events-none absolute inset-y-0 left-0 w-[8%] bg-linear-to-r to-transparent motion-reduce:hidden"
          />
          <div
            aria-hidden="true"
            className="from-surface pointer-events-none absolute inset-y-0 right-0 w-[8%] bg-linear-to-l to-transparent motion-reduce:hidden"
          />
        </div>

        {stats ? (
          <ul className="flex flex-wrap items-center justify-center gap-3" aria-label="Marketplace profiles">
            <li>
              <UpworkTopRatedBadge label={upworkStatusLabel(stats)} href={stats.upworkProfileUrl} />
            </li>
            <li>
              <UpworkJobSuccessBadge label={upworkJobSuccessLabel(stats)} href={stats.upworkProfileUrl} />
            </li>
            <li>
              <FiverrBadge label={fiverrBadgeLabel(stats)} href={stats.fiverrProfileUrl} />
            </li>
          </ul>
        ) : null}
      </div>
    </section>
  );
}
