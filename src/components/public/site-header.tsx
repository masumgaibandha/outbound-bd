"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { buttonClass, ButtonLink } from "@/components/public/button";
import { Container } from "@/components/public/container";
import { ArrowRightIcon, ChevronDownIcon, MenuIcon, XIcon } from "@/components/public/icons";
import { Logo } from "@/components/public/logo";
import {
  isNavItemActive,
  isNavLinkActive,
  NAV_ITEMS,
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
  type NavGroup,
  type NavItem,
  type NavLink,
} from "@/components/public/site-config";

const topLinkClass = (active: boolean) =>
  `focus-visible:outline-action relative flex items-center gap-1 rounded-sm text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-full after:origin-left after:bg-action after:transition-transform ${
    active ? "text-action after:scale-x-100" : "text-ink-muted hover:text-ink after:scale-x-0"
  }`;

/** The small "Free" pill, in brand colours. */
function NavBadge({ children }: { children: string }) {
  return (
    <span className="bg-action/10 text-action ring-action/25 inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[0.625rem] leading-none font-semibold tracking-[0.08em] uppercase ring-1 ring-inset">
      {children}
    </span>
  );
}

export function SiteHeader() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname();

  // Closes the mobile menu on navigation. Adjusted during render (React's
  // recommended pattern for state that depends on a changing prop) rather
  // than in an effect, which would cause an extra cascading render.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setIsMenuOpen(false);
  }

  useEffect(() => {
    if (!isMenuOpen) return;
    document.body.style.overflow = "hidden";
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsMenuOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  return (
    <>
      <header className="border-hairline bg-canvas/95 sticky top-0 z-50 border-b backdrop-blur-sm">
        <Container className="flex h-18 items-center justify-between gap-6 md:h-20">
          <Link
            href="/"
            aria-label="Outbound BD, home"
            className="focus-visible:outline-action shrink-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            {/*
             * The source lockup PNG is cropped tight to its visible pixels
             * (see src/assets/logos), so these heights map directly to the
             * actual rendered mark — not a padded canvas — at roughly
             * 163px/184px/204px wide (~5.1:1 aspect ratio). Sized up from
             * 27/30/33px so the mark reads clearly against the 44px header
             * CTA button and nav text, while staying well inside the h-18
             * (72px) / h-20 (80px) header with room to spare at every
             * breakpoint (verified: no overflow or overlap with nav, CTA,
             * menu button, or announcement banner at 390/768/1440).
             */}
            <Logo className="h-8 w-auto sm:h-9 lg:h-10" priority />
          </Link>

          <div className="flex items-center gap-2 lg:flex-1 lg:justify-end lg:gap-8">
            <nav aria-label="Primary" className="hidden lg:block">
              <ul className="flex items-center gap-6 xl:gap-8">
                {NAV_ITEMS.map((item) => (
                  <li key={item.label}>
                    {item.type === "link" ? (
                      <Link
                        href={item.href}
                        aria-current={isNavLinkActive(pathname, item.href) ? "page" : undefined}
                        data-active={isNavItemActive(pathname, item) || undefined}
                        className={topLinkClass(isNavItemActive(pathname, item))}
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <NavDropdown group={item} pathname={pathname} active={isNavItemActive(pathname, item)} />
                    )}
                  </li>
                ))}
              </ul>
            </nav>

            <ButtonLink
              href={STRATEGY_CALL_HREF}
              tone="action"
              className="hidden whitespace-nowrap sm:inline-flex"
              {...STRATEGY_CALL_LINK_PROPS}
            >
              {STRATEGY_CALL_LABEL}
            </ButtonLink>

            <button
              type="button"
              onClick={() => setIsMenuOpen((open) => !open)}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-nav"
              aria-label={isMenuOpen ? "Close menu" : "Open menu"}
              className={buttonClass({
                tone: "outline",
                className: "size-11 shrink-0 px-0 lg:hidden",
              })}
            >
              {isMenuOpen ? (
                <XIcon width={19} height={19} aria-hidden="true" />
              ) : (
                <MenuIcon width={19} height={19} aria-hidden="true" />
              )}
            </button>
          </div>
        </Container>
      </header>

      {/*
       * Rendered as a sibling of <header>, not a child — the header's
       * backdrop-blur-sm establishes a new containing block for
       * position:fixed descendants (per spec, backdrop-filter behaves
       * like filter/transform here), which was collapsing this panel's
       * fixed top/bottom offsets against the ~73px-tall header instead
       * of the viewport, rendering it at ~1px tall and invisible.
       */}
      {isMenuOpen ? (
        <div
          id="mobile-nav"
          className="border-hairline bg-canvas fixed inset-x-0 top-18 bottom-0 z-40 border-t md:top-20 lg:hidden"
        >
          {/*
           * Closes on any link tap too: the pathname check above misses a
           * link to the current page (e.g. Infrastructure Pricing while on
           * /pricing), which would leave the panel covering the page.
           */}
          <nav
            aria-label="Primary"
            className="h-full overflow-y-auto px-6 py-6"
            onClick={(event) => {
              if ((event.target as Element).closest("a")) setIsMenuOpen(false);
            }}
          >
            <ul className="flex flex-col">
              {NAV_ITEMS.map((item) => (
                <MobileNavItem key={item.label} item={item} pathname={pathname} />
              ))}
            </ul>

            <Link
              href={STRATEGY_CALL_HREF}
              className={buttonClass({
                tone: "action",
                size: "lg",
                fullWidth: true,
                className: "mt-8",
              })}
              {...STRATEGY_CALL_LINK_PROPS}
            >
              {STRATEGY_CALL_LABEL}
            </Link>
          </nav>
        </div>
      ) : null}
    </>
  );
}

function MobileNavItem({ item, pathname }: { item: NavItem; pathname: string | null }) {
  const active = isNavItemActive(pathname, item);

  if (item.type === "link") {
    return (
      <li className="border-hairline border-b">
        <Link
          href={item.href}
          aria-current={isNavLinkActive(pathname, item.href) ? "page" : undefined}
          className={`font-heading focus-visible:outline-action block py-4 text-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 ${
            active ? "text-action" : "text-ink"
          }`}
        >
          {item.label}
        </Link>
      </li>
    );
  }

  const links = item.allLink ? [...item.items, item.allLink] : item.items;
  return (
    <li className="border-hairline border-b">
      <details className="group" open={active}>
        <summary
          className={`font-heading focus-visible:outline-action flex cursor-pointer list-none items-center justify-between gap-2 py-4 text-2xl marker:content-none focus-visible:outline-2 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden ${
            active ? "text-action" : "text-ink"
          }`}
        >
          {item.label}
          <ChevronDownIcon
            width={20}
            height={20}
            aria-hidden="true"
            className="text-ink-muted shrink-0 transition-transform duration-200 group-open:rotate-180"
          />
        </summary>
        <ul className="flex flex-col gap-1 pb-4">
          {links.map((link) => {
            const linkActive = isNavLinkActive(pathname, link.href);
            const isAll = link === item.allLink;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={linkActive ? "page" : undefined}
                  className={`flex items-center gap-2 py-2 text-base ${
                    linkActive ? "text-action font-medium" : isAll ? "text-action font-semibold" : "text-ink-muted"
                  }`}
                >
                  {link.label}
                  {link.badge ? <NavBadge>{link.badge}</NavBadge> : null}
                  {isAll ? <ArrowRightIcon width={16} height={16} aria-hidden="true" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </details>
    </li>
  );
}

/**
 * A disclosure dropdown (button + list of links, not an ARIA menu). Opens on
 * mouse hover, on click or tap, and on Enter, Space or ArrowDown. Arrow keys,
 * Home and End move between its links; Escape, a click or tap outside, and
 * focus leaving it all close it.
 */
function NavDropdown({ group, pathname, active }: { group: NavGroup; pathname: string | null; active: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Opened by a mouse hover: a click then keeps it open instead of closing it.
  const openedByHoverRef = useRef(false);
  // Which link to focus once the panel is shown (it is `hidden` until then).
  const pendingFocusRef = useRef<"first" | "last" | null>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) return;

    if (pendingFocusRef.current) {
      const links = panelLinks();
      (pendingFocusRef.current === "first" ? links[0] : links.at(-1))?.focus();
      pendingFocusRef.current = null;
    }

    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      const hadFocus = containerRef.current?.contains(document.activeElement);
      setIsOpen(false);
      if (hadFocus) triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function panelLinks() {
    return Array.from(panelRef.current?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []);
  }

  function close() {
    openedByHoverRef.current = false;
    setIsOpen(false);
  }

  function handleTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    pendingFocusRef.current = event.key === "ArrowDown" ? "first" : "last";
    openedByHoverRef.current = false;
    if (isOpen) {
      const links = panelLinks();
      (event.key === "ArrowDown" ? links[0] : links.at(-1))?.focus();
      pendingFocusRef.current = null;
    } else {
      setIsOpen(true);
    }
  }

  function handlePanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const links = panelLinks();
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    // ArrowUp from the first link goes back to the trigger.
    let next: HTMLElement | null | undefined;
    if (event.key === "ArrowDown") next = links[(index + 1) % links.length];
    else if (event.key === "ArrowUp") next = index <= 0 ? triggerRef.current : links[index - 1];
    else if (event.key === "Home") next = links[0];
    else if (event.key === "End") next = links.at(-1);
    else return;
    event.preventDefault();
    next?.focus();
  }

  const allLinkActive = group.allLink ? isNavLinkActive(pathname, group.allLink.href) : false;
  const hasDescriptions = group.items.some((item) => item.description);

  return (
    <div
      ref={containerRef}
      className="relative"
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse" || isOpen) return;
        openedByHoverRef.current = true;
        setIsOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") close();
      }}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node)) close();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => {
          if (isOpen && openedByHoverRef.current) {
            openedByHoverRef.current = false;
            return;
          }
          openedByHoverRef.current = false;
          setIsOpen((open) => !open);
        }}
        onKeyDown={handleTriggerKeyDown}
        data-active={active || undefined}
        className={topLinkClass(active)}
      >
        {group.label}
        <ChevronDownIcon
          width={14}
          height={14}
          aria-hidden="true"
          className={`transition-transform duration-200 motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {/* pt-3 bridges the gap under the trigger so a hover never drops. */}
      <div
        ref={panelRef}
        id={panelId}
        hidden={!isOpen}
        onKeyDown={handlePanelKeyDown}
        className="absolute top-full left-1/2 z-50 -translate-x-1/2 pt-3"
      >
        <div
          className={`border-hairline bg-surface rounded-2xl border p-2 shadow-[0_24px_48px_-24px_rgb(26_24_21/0.35)] ${
            hasDescriptions ? "w-80" : "w-64"
          }`}
        >
          <ul className="flex flex-col">
            {group.items.map((item) => (
              <li key={item.href}>
                <DropdownLink item={item} active={isNavLinkActive(pathname, item.href)} onNavigate={close} />
              </li>
            ))}
          </ul>
          {group.allLink ? (
            <div className="border-hairline mt-1 border-t pt-1">
              <Link
                href={group.allLink.href}
                onClick={close}
                aria-current={allLinkActive ? "page" : undefined}
                className="text-action hover:bg-canvas-alt focus-visible:outline-action flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
              >
                {group.allLink.label}
                <ArrowRightIcon width={15} height={15} aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function DropdownLink({ item, active, onNavigate }: { item: NavLink; active: boolean; onNavigate: () => void }) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`hover:bg-canvas-alt focus-visible:outline-action group/link block rounded-lg px-3 py-2.5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 ${
        active ? "bg-canvas-alt" : ""
      }`}
    >
      <span
        className={`flex items-center gap-2 text-sm font-medium whitespace-nowrap ${
          active ? "text-action" : "text-ink group-hover/link:text-action"
        }`}
      >
        {item.label}
        {item.badge ? <NavBadge>{item.badge}</NavBadge> : null}
      </span>
      {item.description ? (
        <span className="text-ink-muted mt-0.5 block text-xs leading-snug">{item.description}</span>
      ) : null}
    </Link>
  );
}
