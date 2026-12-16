"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { NEW_MENU_ITEMS } from "@/components/admin/nav-config";
import { adminButtonClass } from "@/components/admin/ui/button";
import { ChevronDownIcon, PlusIcon } from "@/components/admin/ui/icons";

/**
 * "+ New" in the top bar: a disclosure of links to the four create pages
 * (lead, client, payment, post). Plain links, so each works without
 * JavaScript too once the list is open. Escape, a click outside and every
 * link close it; Escape puts focus back on the button.
 */
export function NewMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = `new-menu${useId().replace(/:/g, "")}`;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
        data-testid="new-menu-button"
        className={adminButtonClass({ size: "sm", className: "h-9 gap-1.5 px-3" })}
      >
        <PlusIcon className="size-4" />
        New
        <ChevronDownIcon className="size-3.5 opacity-80" />
      </button>
      {open ? (
        <ul
          id={listId}
          className="absolute right-0 z-40 mt-2 w-48 overflow-hidden rounded-lg border border-hairline bg-surface py-1 shadow-[0_8px_24px_rgba(26,24,21,0.12)]"
        >
          {NEW_MENU_ITEMS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className="block px-4 py-2 text-sm text-ink hover:bg-canvas-alt focus-visible:bg-canvas-alt focus-visible:outline-none"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
