import type { ReactNode, SVGProps } from "react";

import { MarketplaceLogo } from "@/components/public/marketplace-links";
import { EXTERNAL_LINK_PROPS } from "@/components/public/site-config";
import { SOCIAL_LINKS, type SocialIcon } from "@/lib/social-links";

type IconProps = SVGProps<SVGSVGElement>;

function FilledIcon({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      {children}
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <FilledIcon>
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </FilledIcon>
  );
}

function FacebookIcon() {
  return (
    <FilledIcon>
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </FilledIcon>
  );
}

function GoogleIcon() {
  return (
    <FilledIcon>
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
    </FilledIcon>
  );
}

/** Clutch's mark, simplified: an open "C" around a dot, in one colour. */
function ClutchIcon() {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="none" aria-hidden="true" focusable="false">
      <path d="M18.4 7.2a8 8 0 1 0 0 9.6" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <circle cx={12} cy={12} r={2.6} fill="currentColor" />
    </svg>
  );
}

function Icon({ icon }: { icon: SocialIcon }) {
  switch (icon) {
    case "linkedin":
      return <LinkedInIcon />;
    case "facebook":
      return <FacebookIcon />;
    case "google":
      return <GoogleIcon />;
    case "clutch":
      return <ClutchIcon />;
    // Upwork and Fiverr use their own white logo files (Upwork's brand rule:
    // black or white only, at least 18px tall), never a redrawn mark.
    case "upwork":
      return <MarketplaceLogo platform="Upwork" tone="white" />;
    case "fiverr":
      return <MarketplaceLogo platform="Fiverr" tone="white" />;
  }
}

/**
 * Round icon links to every profile in `SOCIAL_LINKS`, for the dark footer.
 * 36px circles with a 6px gap below `sm`, so all seven fit one row at 360px
 * (288px, which still fits beside a desktop scrollbar).
 */
export function FooterSocialLinks({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-1.5 sm:gap-2.5 ${className}`} aria-label="Outbound BD elsewhere">
      {SOCIAL_LINKS.map((link) => (
        <li key={link.id}>
          <a
            href={link.url}
            {...EXTERNAL_LINK_PROPS}
            aria-label={`${link.label} (opens in a new tab)`}
            title={link.label}
            className="border-on-dark/20 text-on-dark/75 hover:border-action-dark hover:text-action-dark focus-visible:outline-action-dark inline-flex size-9 items-center sm:size-10 justify-center rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <Icon icon={link.icon} />
          </a>
        </li>
      ))}
    </ul>
  );
}
