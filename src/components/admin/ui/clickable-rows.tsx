"use client";

import type { MouseEvent, ReactNode } from "react";

const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role='button']";

/**
 * Makes every `tr[data-href]` inside it open its page on click, for a
 * table whose rows each stand for one record. A mouse convenience only:
 * each row's primary cell still holds a real link, which is what keyboard
 * and screen reader users reach, and what this clicks, so navigation stays
 * client-side. Clicks on a control inside the row, or that end a text
 * selection, are left alone; Ctrl or Cmd click opens a new tab.
 */
export function ClickableRows({ children, className }: { children: ReactNode; className?: string }) {
  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest(INTERACTIVE)) return;
    if (window.getSelection()?.toString()) return;
    const row = target.closest<HTMLElement>("tr[data-href]");
    const href = row?.dataset.href;
    if (!row || !href) return;
    if (event.metaKey || event.ctrlKey) {
      window.open(href, "_blank", "noopener");
      return;
    }
    const link = Array.from(row.querySelectorAll("a")).find((anchor) => anchor.getAttribute("href") === href);
    if (link) link.click();
    else window.location.assign(href);
  }

  return (
    <div onClick={onClick} className={className}>
      {children}
    </div>
  );
}
