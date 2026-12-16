import type { ComponentType, SVGProps } from "react";

import {
  BlogIcon,
  ClientsIcon,
  ContentIcon,
  FollowUpsIcon,
  LeadsIcon,
  OrdersIcon,
  PaymentsIcon,
  ReportsIcon,
  TodayIcon,
  ToolsIcon,
} from "@/components/admin/ui/icons";

/**
 * The `/admin` navigation, in one place: the desktop sidebar, the mobile
 * "More" sheet and the bottom tab bar all read it, and so does the page
 * header's eyebrow (the group a page belongs to). Client-safe: no server
 * imports.
 *
 * "Today" stands alone at the top; everything else sits in a group. Lead
 * views that used to be nav items (the board, the import) are reached from
 * the Leads page itself, so they belong to Leads here.
 */

export interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export interface NavGroup {
  /** `null` for the ungrouped Today link at the top. */
  label: string | null;
  items: NavItem[];
}

export const ADMIN_NAV: NavGroup[] = [
  { label: null, items: [{ href: "/admin", label: "Today", icon: TodayIcon }] },
  {
    label: "Pipeline",
    items: [
      { href: "/admin/leads", label: "Leads", icon: LeadsIcon },
      { href: "/admin/follow-ups", label: "Follow-ups", icon: FollowUpsIcon },
    ],
  },
  {
    label: "Orders",
    items: [{ href: "/admin/inbox-orders", label: "Inbox orders", icon: OrdersIcon }],
  },
  {
    label: "Revenue",
    items: [
      { href: "/admin/clients", label: "Clients", icon: ClientsIcon },
      { href: "/admin/payments", label: "Payments", icon: PaymentsIcon },
    ],
  },
  {
    label: "Growth",
    items: [
      { href: "/admin/free-tools", label: "Free tools", icon: ToolsIcon },
      { href: "/admin/content", label: "Content", icon: ContentIcon },
      { href: "/admin/blog", label: "Blog", icon: BlogIcon },
      { href: "/admin/reports", label: "Reports", icon: ReportsIcon },
    ],
  },
];

/** The four destinations on the mobile tab bar; "More" opens the full nav. */
export const MOBILE_TABS: NavItem[] = [
  { href: "/admin", label: "Today", icon: TodayIcon },
  { href: "/admin/leads", label: "Leads", icon: LeadsIcon },
  { href: "/admin/inbox-orders", label: "Orders", icon: OrdersIcon },
  { href: "/admin/clients", label: "Clients", icon: ClientsIcon },
];

/** The "+ New" menu. Every entry is a real page that creates one record. */
export const NEW_MENU_ITEMS = [
  { href: "/admin/leads/new", label: "New lead" },
  { href: "/admin/clients/new", label: "New client" },
  { href: "/admin/payments/new", label: "New payment" },
  { href: "/admin/blog/new", label: "New post" },
] as const;

const ADMIN_HOME_HREF = "/admin";

const ALL_ITEMS = ADMIN_NAV.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })));

/**
 * The nav item a path belongs to: the longest href that is the path or a
 * parent of it. Today (`/admin`) only matches itself, never every page.
 */
export function activeNavHref(pathname: string | null, hrefs: string[] = ALL_ITEMS.map((item) => item.href)): string | null {
  if (!pathname) return null;
  let best: string | null = null;
  for (const href of hrefs) {
    const matches = pathname === href || (href !== ADMIN_HOME_HREF && pathname.startsWith(`${href}/`));
    if (matches && (!best || href.length > best.length)) best = href;
  }
  return best;
}

/** The small-caps eyebrow over a page title: the nav group the page lives in. */
export function navSectionFor(pathname: string | null): string | null {
  if (!pathname) return null;
  if (pathname === "/admin/account" || pathname.startsWith("/admin/account/")) return "Account";
  const href = activeNavHref(pathname);
  if (!href) return null;
  const item = ALL_ITEMS.find((entry) => entry.href === href);
  return item?.group ?? item?.label ?? null;
}
