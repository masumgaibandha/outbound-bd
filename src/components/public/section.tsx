import { cn } from "tailwind-variants";
import type { ReactNode } from "react";

import { Container } from "@/components/public/container";

export type SectionTone = "canvas" | "canvasAlt" | "dark";

const toneClasses: Record<SectionTone, string> = {
  canvas: "bg-canvas",
  canvasAlt: "bg-canvas-alt",
  dark: "bg-ink text-on-dark",
};

type SectionProps = {
  id?: string;
  children: ReactNode;
  tone?: SectionTone;
  className?: string;
  labelledBy?: string;
  bleed?: boolean;
  /** Tighter rhythm for homepage teaser sections stacked closely together. */
  compact?: boolean;
  /**
   * Replaces the default vertical padding entirely (e.g.
   * "pt-8 md:pt-10 pb-20 md:pb-28"). Use this instead of putting
   * `pt-*`/`pb-*`/`py-*` in `className`: `cn` here does not merge
   * conflicting Tailwind classes, so `py-20` + `pt-8` on one element
   * resolves by stylesheet order, which differs between dev and production.
   */
  paddingClassName?: string;
};

/**
 * Owns vertical rhythm and banding for every section on the page —
 * individual sections should not set their own `py-*` via `className`;
 * pass `paddingClassName` to override the default rhythm instead.
 */
export function Section({
  id,
  children,
  tone = "canvas",
  className,
  labelledBy,
  bleed = false,
  compact = false,
  paddingClassName,
}: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        paddingClassName ?? (compact ? "py-16 md:py-20" : "py-20 md:py-28"),
        toneClasses[tone],
        className,
      )}
    >
      {bleed ? children : <Container>{children}</Container>}
    </section>
  );
}

/**
 * A hairline between two dark Ink bands that sit back to back, so they read
 * as separate sections instead of one long block.
 */
export function DarkBandDivider() {
  return (
    <div aria-hidden="true" className="bg-ink">
      <Container>
        <div className="border-on-dark/10 border-t" />
      </Container>
    </div>
  );
}
