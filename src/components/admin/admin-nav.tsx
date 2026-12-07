"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";

import { cx } from "@/components/admin/ui/cx";
import {
  BlogIcon,
  BoardIcon,
  ClientsIcon,
  ContentIcon,
  DashboardIcon,
  ImportIcon,
  LeadsIcon,
  PaymentsIcon,
} from "@/components/admin/ui/icons";

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

export const ADMIN_NAV: NavGroup[] = [
  { label: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: DashboardIcon }] },
  {
    label: "Pipeline",
    items: [
      { href: "/admin/leads", label: "Leads", icon: LeadsIcon },
      { href: "/admin/leads/board", label: "Board", icon: BoardIcon },
      { href: "/admin/leads/import", label: "Import", icon: ImportIcon },
    ],
  },
  {
    label: "Revenue",
    items: [
      { href: "/admin/clients", label: "Clients", icon: ClientsIcon },
      { href: "/admin/payments", label: "Payments", icon: PaymentsIcon },
    ],
  },
  {
    label: "Website",
    items: [
      { href: "/admin/content", label: "Content", icon: ContentIcon },
      { href: "/admin/blog", label: "Blog", icon: BlogIcon },
    ],
  },
];

const ALL_HREFS = ADMIN_NAV.flatMap((group) => group.items.map((item) => item.href));

/** The nav item a path belongs to: the longest href that is the path or a parent of it. */
export function activeNavHref(pathname: string | null): string | null {
  if (!pathname) return null;
  let best: string | null = null;
  for (const href of ALL_HREFS) {
    const matches = pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (!best || href.length > best.length)) best = href;
  }
  return best;
}

/** The sidebar's link list, shared by the desktop sidebar and the mobile drawer. */
export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const active = activeNavHref(usePathname());

  return (
    <nav aria-label="Admin" className="flex flex-col gap-6">
      {ADMIN_NAV.map((group) => (
        <div key={group.label}>
          <p className="px-3 text-[0.65rem] font-semibold tracking-[0.16em] text-on-dark-muted/80 uppercase">
            {group.label}
          </p>
          <ul className="mt-2 flex flex-col gap-0.5">
            {group.items.map((item) => {
              const isActive = item.href === active;
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cx(
                      "relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-dark",
                      isActive
                        ? "bg-white/10 font-medium text-white before:absolute before:inset-y-2 before:-left-3 before:w-1 before:rounded-r-full before:bg-action-dark"
                        : "text-on-dark-muted hover:bg-white/5 hover:text-on-dark",
                    )}
                  >
                    <Icon className={cx("size-[1.15rem]", isActive ? "text-action-dark" : "")} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
