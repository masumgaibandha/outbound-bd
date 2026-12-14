import { SERVICES } from "@/components/public/services-data";

export const CONTACT_EMAIL = "masum@outboundbd.com";

// Outbound BD is consultation-led, not self-serve checkout: every pricing
// and service CTA routes here rather than to a purchase flow.
export const REQUEST_PROPOSAL_HREF = "/contact";

// The single confirmed public Calendly booking link. Every booking CTA
// site-wide reads STRATEGY_CALL_HREF below rather than this constant
// directly, so there is exactly one place to change it. If this is ever
// cleared, STRATEGY_CALL_HREF falls back to the contact form — never fill
// it with a placeholder, "#", or an example.com URL. Exported only for
// the auto-reply emails (src/lib/agency-auto-reply.ts), which need an
// absolute link and omit the booking line instead of using the fallback.
export const CALENDLY_URL = "https://calendly.com/almasumbd/discovery-call";

export const STRATEGY_CALL_HREF = CALENDLY_URL || REQUEST_PROPOSAL_HREF;

// Visible label for every booking CTA — kept centralized alongside the
// href so wording and destination can never drift apart.
export const STRATEGY_CALL_LABEL = "Book a Discovery Call";

// Spread onto every booking CTA `<Link>`/`<a>`. Only opens in a new tab
// with rel="noopener noreferrer" when the href is actually external
// (i.e. the real Calendly URL is configured) — if CALENDLY_URL is ever
// cleared and STRATEGY_CALL_HREF falls back to the in-site /contact page,
// this correctly stops adding target="_blank".
export const STRATEGY_CALL_LINK_PROPS = CALENDLY_URL
  ? ({ target: "_blank", rel: "noopener noreferrer" } as const)
  : {};

// Controls only the masterclass announcement banner on agency pages
// (src/app/(public)/layout.tsx and src/app/not-found.tsx). Set to true to
// show it again. The banner still also requires
// MASTERCLASS_REGISTRATION_ENABLED, so it never advertises a closed
// registration. Flipping this never affects registration, payment,
// indexing or the sitemap, which read MASTERCLASS_REGISTRATION_ENABLED only.
export const SHOW_MASTERCLASS_BANNER = false;

// The founder's official public Upwork profile — the single source for the
// "View verified Upwork profile" link shown near founder stats. Centralized
// here so it's set in exactly one place; every consumer also spreads
// EXTERNAL_LINK_PROPS so the tab-safety attributes can't drift out of sync.
export const UPWORK_PROFILE_URL =
  "https://www.upwork.com/freelancers/~01a5eccfaf40a8a065?viewMode=1";

// The founder's public Fiverr profile. Same rules as UPWORK_PROFILE_URL.
export const FIVERR_PROFILE_URL = "https://www.fiverr.com/expertlead";

// The founder's public LinkedIn profile. Same rules as UPWORK_PROFILE_URL:
// one place to change it, and every consumer spreads EXTERNAL_LINK_PROPS.
export const LINKEDIN_PROFILE_URL = "https://www.linkedin.com/in/almasumbd/";

export const EXTERNAL_LINK_PROPS = {
  target: "_blank",
  rel: "noopener noreferrer",
} as const;

export type NavLink = {
  href: string;
  label: string;
  /** One line under the label, shown in the header dropdowns. */
  description?: string;
  /** A small pill after the label, e.g. "Free". */
  badge?: string;
};

export type NavGroup = {
  label: string;
  items: NavLink[];
  /** The "see everything" link, set apart at the bottom of the dropdown. */
  allLink?: NavLink;
  /**
   * Path prefixes that make this group the current one, so the group is
   * highlighted on every page it covers (e.g. /tools covers the checker).
   */
  activePrefixes: string[];
};

export type NavItem = ({ type: "link" } & NavLink) | ({ type: "dropdown" } & NavGroup);

/** True when `pathname` is `prefix` itself or a page under it. */
export function isPathUnder(pathname: string | null, prefix: string) {
  if (!pathname) return false;
  if (prefix === "/") return pathname === "/";
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** True when a dropdown link is the current page. Anchor links never are. */
export function isNavLinkActive(pathname: string | null, href: string) {
  if (href.includes("#")) return false;
  return pathname === href;
}

/** True when the current page belongs to a top-level nav item. */
export function isNavItemActive(pathname: string | null, item: NavItem) {
  if (item.type === "link") return isPathUnder(pathname, item.href);
  return item.activePrefixes.some((prefix) => isPathUnder(pathname, prefix));
}

export const INFRASTRUCTURE_PRICING_HREF = "/pricing#infrastructure";
export const DELIVERABILITY_CHECKER_HREF = "/tools/email-deliverability-checker";
/** The inbox order page: linked from the infrastructure pricing section and the footer only, not the header. */
export const MAILBOX_ORDER_HREF = "/cold-email-inboxes";

export const SERVICES_NAV: NavGroup = {
  label: "Services",
  items: [
    ...SERVICES.map((service) => ({
      href: `/services/${service.slug}`,
      label: service.navLabel,
    })),
    { href: INFRASTRUCTURE_PRICING_HREF, label: "Infrastructure Pricing" },
  ],
  allLink: { href: "/services", label: "All services" },
  activePrefixes: ["/services"],
};

export const PROOF_NAV: NavGroup = {
  label: "Proof",
  items: [
    { href: "/results", label: "Results", description: "Campaign screenshots and client feedback" },
    { href: "/case-studies", label: "Case Studies", description: "Full client campaigns, step by step" },
    { href: "/track-record", label: "Track Record", description: "Projects and reviews across Upwork and Fiverr" },
  ],
  activePrefixes: ["/results", "/case-studies", "/track-record", "/testimonials"],
};

export const FREE_TOOLS_NAV: NavGroup = {
  label: "Free Tools",
  items: [
    {
      href: DELIVERABILITY_CHECKER_HREF,
      label: "Email Deliverability Checker",
      description: "Test SPF, DKIM, DMARC and MX in seconds",
      badge: "Free",
    },
    { href: "/blog", label: "Blog", description: "Cold email and outbound guides" },
  ],
  allLink: { href: "/tools", label: "All free tools" },
  activePrefixes: ["/tools", "/blog"],
};

// Primary site navigation: at most five items plus the booking CTA, every
// label on one line from 1024px up. "Home" is dropped since the logo
// already links there. Contact, How It Works and FAQ are not in the bar;
// they stay reachable from the footer and in-page links (/about links to
// /contact). /about/founder is reached from /about and the footer.
export const NAV_ITEMS: NavItem[] = [
  { type: "dropdown", ...SERVICES_NAV },
  { type: "dropdown", ...PROOF_NAV },
  { type: "link", href: "/pricing", label: "Pricing" },
  { type: "dropdown", ...FREE_TOOLS_NAV },
  { type: "link", href: "/about", label: "About" },
];

export type FooterGroup = { label: string; links: NavLink[] };

function withAllLink(group: NavGroup): NavLink[] {
  return group.allLink ? [...group.items, group.allLink] : group.items;
}

// Footer columns, grouped the same way as the header, plus the pages the
// header leaves out (Testimonials, How It Works, Tools I Use, FAQ, Contact).
// /tools-i-use is footer only by design: it is never added to NAV_ITEMS.
export const FOOTER_GROUPS: FooterGroup[] = [
  {
    label: "Services",
    links: [...SERVICES_NAV.items, { href: MAILBOX_ORDER_HREF, label: "Order Inboxes" }, ...(SERVICES_NAV.allLink ? [SERVICES_NAV.allLink] : [])],
  },
  { label: "Proof", links: [...PROOF_NAV.items, { href: "/testimonials", label: "Testimonials" }] },
  { label: "Free Tools", links: withAllLink(FREE_TOOLS_NAV) },
  {
    label: "Company",
    links: [
      { href: "/about", label: "About Outbound BD" },
      { href: "/about/founder", label: "About the Founder" },
      { href: "/how-it-works", label: "How It Works" },
      { href: "/tools-i-use", label: "Tools I Use" },
      { href: "/pricing", label: "Pricing" },
      { href: "/faq", label: "FAQ" },
      { href: "/contact", label: "Contact" },
    ],
  },
];

// Legal-only row in the footer's bottom bar — kept separate from the
// Explore column, same convention as most B2B sites (and the MasumDev
// reference's own footer legal-links row).
export const FOOTER_LEGAL_LINKS: NavLink[] = [
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms-of-service", label: "Terms of Service" },
];
