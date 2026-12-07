import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";

/**
 * Small status pill. Every tone comes from the brand tokens; meaning is
 * always carried by the text inside, never by colour alone.
 */
export type BadgeTone = "neutral" | "accent" | "action" | "solid" | "dark" | "success" | "error" | "muted";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-canvas-alt text-ink ring-hairline",
  accent: "bg-accent text-accent-ink ring-accent-ink/15",
  action: "bg-action/10 text-action-hover ring-action/20",
  solid: "bg-action text-white ring-action",
  dark: "bg-ink text-on-dark ring-ink",
  success: "bg-success/10 text-success ring-success/25",
  error: "bg-error/10 text-error ring-error/20",
  muted: "bg-surface text-ink-muted ring-hairline",
};

export function Badge({ tone = "neutral", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
