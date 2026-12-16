import { cx } from "@/components/admin/ui/cx";

/**
 * Button classes for `/admin`. A plain function (not a component) so it
 * styles `<button>`, `<Link>` and `<a>` alike, from server or client code.
 * Admin buttons are rounded rectangles, not the public site's pills: this
 * is a working tool, and dense rows read better with square-ish controls.
 * Terracotta is the primary action only; every other control is ink on
 * paper. Hover darkens it (action-hover #963A22): white text on the lighter
 * Action #D4674A is about 3.6:1, under WCAG AA for button text.
 */
export type AdminButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type AdminButtonSize = "sm" | "md";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action " +
  "disabled:pointer-events-none disabled:opacity-55";

const VARIANTS: Record<AdminButtonVariant, string> = {
  primary: "bg-action text-white hover:bg-action-hover",
  secondary: "border border-hairline bg-surface text-ink hover:border-ink-muted/40 hover:bg-canvas-alt",
  ghost: "text-ink-muted hover:bg-canvas-alt hover:text-ink",
  danger: "border border-error/30 bg-surface text-error hover:bg-error/5",
};

const SIZES: Record<AdminButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
};

export function adminButtonClass({
  variant = "primary",
  size = "md",
  className,
}: { variant?: AdminButtonVariant; size?: AdminButtonSize; className?: string } = {}): string {
  return cx(BASE, VARIANTS[variant], SIZES[size], className);
}
