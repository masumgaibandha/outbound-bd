/**
 * Every public social and marketplace profile for Outbound BD, in one place.
 * The footer icon row and the Organization JSON-LD `sameAs` list both read
 * this array, so a new profile only needs one entry here (plus an icon in
 * `src/components/public/social-links.tsx` if its `icon` is new).
 *
 * `UPWORK_PROFILE_URL` / `FIVERR_PROFILE_URL` / `LINKEDIN_PROFILE_URL` in
 * `site-config.ts` are the founder-proof links used next to stats; they are
 * separate on purpose (the Upwork one carries `?viewMode=1`).
 */

export type SocialIcon = "linkedin" | "facebook" | "upwork" | "fiverr" | "clutch" | "google";

export type SocialLink = {
  id: string;
  /** Visible name, also used for the link's aria-label. */
  label: string;
  url: string;
  icon: SocialIcon;
};

export const SOCIAL_LINKS: readonly SocialLink[] = [
  { id: "linkedin-company", label: "Outbound BD on LinkedIn", url: "https://www.linkedin.com/company/outboundbd", icon: "linkedin" },
  { id: "linkedin-founder", label: "Founder on LinkedIn", url: "https://www.linkedin.com/in/almasumbd", icon: "linkedin" },
  { id: "facebook", label: "Outbound BD on Facebook", url: "https://www.facebook.com/outboundbd", icon: "facebook" },
  { id: "upwork", label: "Upwork profile", url: "https://www.upwork.com/freelancers/~01a5eccfaf40a8a065", icon: "upwork" },
  { id: "fiverr", label: "Fiverr profile", url: "https://www.fiverr.com/expertlead", icon: "fiverr" },
  { id: "clutch", label: "Outbound BD on Clutch", url: "https://clutch.co/profile/outbound-bd", icon: "clutch" },
  { id: "google-business", label: "Outbound BD on Google", url: "https://share.google/DMxVLUSAwvAaPoyng", icon: "google" },
];

/** The profile URLs for the Organization schema's `sameAs`. */
export const SOCIAL_PROFILE_URLS: string[] = SOCIAL_LINKS.map((link) => link.url);
