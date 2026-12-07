"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { AdminNav } from "@/components/admin/admin-nav";
import { CloseIcon, MenuIcon } from "@/components/admin/ui/icons";

/**
 * The top bar and slide-out nav drawer below `lg`. The drawer's nav is only
 * rendered while it is open, so the page never holds two copies of the
 * links. Escape, the backdrop and every link close it; focus moves into it
 * on open and back to the menu button on close.
 */
export function AdminMobileBar({ logo, footer }: { logo: ReactNode; footer: ReactNode }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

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

  return (
    <div className="lg:hidden">
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-ink px-4">
        {logo}
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="admin-mobile-nav"
          className="-mr-2 flex size-10 items-center justify-center rounded-lg text-on-dark hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-action-dark"
        >
          <MenuIcon />
          <span className="sr-only">Open menu</span>
        </button>
      </div>

      {open ? (
        <div className="fixed inset-0 z-40" id="admin-mobile-nav">
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
          />
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Admin menu"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-ink px-5 py-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              {logo}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="-mr-2 flex size-10 items-center justify-center rounded-lg text-on-dark hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-action-dark"
              >
                <CloseIcon />
                <span className="sr-only">Close menu</span>
              </button>
            </div>
            <div className="mt-8 flex-1 overflow-y-auto">
              <AdminNav onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-white/10 pt-4">{footer}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
