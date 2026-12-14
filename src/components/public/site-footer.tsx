import Link from "next/link";

import { Container } from "@/components/public/container";
import { ArrowUpRightIcon, MailIcon } from "@/components/public/icons";
import { Logo } from "@/components/public/logo";
import { FooterSocialLinks } from "@/components/public/social-links";
import {
  CONTACT_EMAIL,
  FOOTER_GROUPS,
  FOOTER_LEGAL_LINKS,
  STRATEGY_CALL_HREF,
  STRATEGY_CALL_LABEL,
  STRATEGY_CALL_LINK_PROPS,
} from "@/components/public/site-config";

const CURRENT_YEAR = new Date().getFullYear();

const linkClass =
  "text-on-dark/75 hover:text-action-dark focus-visible:outline-action-dark inline-flex items-center gap-2 rounded-sm text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4";

const headingClass =
  "text-on-dark-muted text-xs font-semibold tracking-[0.16em] uppercase";

/** Footer columns follow the header's groups: Services, Proof, Free Tools, then Company. */
export function SiteFooter() {
  return (
    <footer className="bg-ink text-on-dark">
      <Container className="py-14 md:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr] lg:gap-8">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo surface="dark" className="h-6 w-auto" />
            <p className="text-on-dark-muted mt-5 max-w-xs text-sm leading-relaxed">
              B2B cold email and lead generation for revenue teams who need
              predictable, qualified conversations.
            </p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-on-dark hover:text-action-dark decoration-action-dark focus-visible:outline-action-dark mt-4 inline-flex items-center gap-2 rounded-sm text-sm font-medium underline decoration-2 underline-offset-4 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <MailIcon width={16} height={16} aria-hidden="true" />
              {CONTACT_EMAIL}
            </a>
            <p className="mt-4">
              <Link href={STRATEGY_CALL_HREF} className={`${linkClass} font-medium`} {...STRATEGY_CALL_LINK_PROPS}>
                {STRATEGY_CALL_LABEL}
                <ArrowUpRightIcon width={14} height={14} aria-hidden="true" />
              </Link>
            </p>
          </div>

          {FOOTER_GROUPS.map((group) => (
            <nav key={group.label} aria-label={group.label}>
              <h3 className={headingClass}>{group.label}</h3>
              <ul className="mt-4 space-y-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClass}>
                      {link.label}
                      {link.badge ? (
                        <span className="bg-action-dark/15 text-action-dark ring-action-dark/30 rounded-full px-2 py-0.5 text-[0.625rem] leading-none font-semibold tracking-[0.08em] uppercase ring-1 ring-inset">
                          {link.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* The seven profile icons get their own full-width row: in the
            brand column they wrapped 5 + 2 on desktop. */}
        <FooterSocialLinks className="mt-12" />
      </Container>

      {/* Full-bleed bottom bar reads as the page's final rule. */}
      <div className="border-on-dark/15 border-t">
        <Container className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-on-dark-muted text-xs">
            &copy; {CURRENT_YEAR} Outbound BD. All rights reserved.
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
            {FOOTER_LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-on-dark-muted hover:text-action-dark focus-visible:outline-action-dark rounded-sm text-xs transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </div>
    </footer>
  );
}
