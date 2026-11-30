"use client";

import type { MouseEvent, ReactNode } from "react";

import { buttonClass, type ButtonTone } from "@/components/public/button";

/**
 * A plain `#id` anchor (so it still works with JS off), upgraded to a smooth
 * scroll on click. Same approach as AgencyScrollToFormLink: per click rather
 * than a global `scroll-behavior: smooth` rule, and an instant jump for
 * visitors who prefer reduced motion. The target's own `scroll-margin-top`
 * (globals.css) keeps it clear of the sticky header.
 */
export function ScrollToSectionLink({
  targetId,
  children,
  tone = "outline",
  size = "lg",
}: {
  targetId: string;
  children: ReactNode;
  tone?: ButtonTone;
  size?: "md" | "lg";
}) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    const target = document.getElementById(targetId);
    if (!target) return;
    event.preventDefault();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    window.history.replaceState(null, "", `#${targetId}`);
  }

  return (
    <a href={`#${targetId}`} onClick={handleClick} className={buttonClass({ tone, size })}>
      {children}
    </a>
  );
}
