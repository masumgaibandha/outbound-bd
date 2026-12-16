"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { AdminNav } from "@/components/admin/admin-nav";
import { MOBILE_TABS, activeNavHref } from "@/components/admin/nav-config";
import { cx } from "@/components/admin/ui/cx";
import { CloseIcon, MoreIcon } from "@/components/admin/ui/icons";

/** Each tab's word under its icon. Always shown: an icon alone is a guess. */
const TAB_LABEL = "block text-[0.6875rem] leading-none font-medium tracking-wide";

/**
 * The bottom tab bar below `lg`: Today, Leads, Orders, Clients, and More,
 * which opens the whole nav (plus Account, View site and Sign out) in a
 * sheet. The sheet's nav is only rendered while it is open, so the page
 * never holds two copies of the links. Escape, the backdrop and every link
 * close it; focus moves into it on open and back to More on close.
 */
export function AdminMobileTabs({ footer }: { footer: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const activeTab = activeNavHref(pathname, MOBILE_TABS.map((tab) => tab.href));

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("a, button")?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    const button = buttonRef.current;
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      button?.focus();
    };
  }, [open]);

  const tabClass = (active: boolean) =>
    cx(
      "flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 transition-colors",
      "focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ink",
      active ? "text-ink" : "text-ink-muted hover:text-ink",
    );

  return (
    <div className="lg:hidden">
      {/* The 64px row holds the tabs; the home-indicator inset is padding
          under it, so it can never squeeze the labels out. */}
      <nav
        aria-label="Admin tabs"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-canvas-alt/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <div className="flex h-16">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = !open && tab.href === activeTab;
            return (
              <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
                <Icon className="size-5 shrink-0" />
                <span className={TAB_LABEL}>{tab.label}</span>
              </Link>
            );
          })}
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-controls="admin-more-sheet"
            className={tabClass(open || (activeTab === null && pathname !== null))}
          >
            <MoreIcon className="size-5 shrink-0" />
            <span className={TAB_LABEL}>More</span>
          </button>
        </div>
      </nav>

      {open ? (
        <div className="fixed inset-0 z-40" id="admin-more-sheet">
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/40"
          />
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Admin menu"
            className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-xl border-t border-hairline bg-canvas-alt px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between">
              <p className="px-3 font-heading text-lg text-ink">Menu</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex size-10 items-center justify-center rounded-md text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-ink"
              >
                <CloseIcon />
                <span className="sr-only">Close menu</span>
              </button>
            </div>
            <div className="mt-2 flex-1 overflow-y-auto">
              <AdminNav onNavigate={() => setOpen(false)} />
            </div>
            {/* Account and View site are links: following one closes the sheet too. */}
            <div
              className="mt-4 border-t border-hairline pt-3"
              onClickCapture={(event) => {
                if ((event.target as HTMLElement).closest("a")) setOpen(false);
              }}
            >
              {footer}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
