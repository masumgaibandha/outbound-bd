import Link from "next/link";
import type { ComponentType, SVGProps } from "react";

import { HOME_SERVICE_RESULTS } from "@/components/public/home-copy";
import {
  ArrowRightIcon,
  InboxIcon,
  MailIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/public/icons";
import { SectionHeading } from "@/components/public/section-heading";
import { Section } from "@/components/public/section";
import { SERVICES, type ServiceSlug } from "@/components/public/services-data";

const SERVICE_ICONS: Record<ServiceSlug, ComponentType<SVGProps<SVGSVGElement>>> = {
  "cold-email-outreach": MailIcon,
  "lead-generation": UsersIcon,
  "email-infrastructure": ShieldIcon,
  "email-deliverability": InboxIcon,
};

export function ServicesSection() {
  return (
    <Section id="services" tone="canvas" labelledBy="services-heading">
      <div id="services-heading">
        <SectionHeading
          eyebrow="Core services"
          title="Everything cold email needs to work, in one program"
          size="lg"
        />
      </div>
      <p className="text-ink-muted mx-auto mt-6 max-w-prose text-center text-base leading-relaxed text-pretty md:text-lg">
        Four disciplines, handled by one specialist, so nothing falls through
        the cracks between strategy and send.
      </p>

      <ul className="mt-14 grid gap-6 md:grid-cols-2">
        {SERVICES.map((service, index) => {
          const Icon = SERVICE_ICONS[service.slug];
          const result = HOME_SERVICE_RESULTS[service.slug];
          return (
            <li key={service.slug} data-reveal>
              <Link
                href={`/services/${service.slug}`}
                className="card-interactive border-hairline bg-surface group flex h-full flex-col rounded-2xl border p-8 hover:shadow-[0_24px_48px_-28px_rgb(26_24_21/0.45)] md:p-10"
              >
                <div className="flex items-start justify-between gap-6">
                  <span
                    aria-hidden="true"
                    className="bg-ink text-on-dark group-hover:bg-action grid size-12 place-items-center rounded-xl transition-colors duration-200"
                  >
                    <Icon width={22} height={22} />
                  </span>
                  <span
                    aria-hidden="true"
                    className="font-heading stat-num text-ink/15 text-6xl leading-none font-bold tracking-tight md:text-7xl"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>

                <h3 className="font-heading text-ink mt-8 text-2xl leading-tight font-bold tracking-tight md:text-3xl">
                  {service.navLabel}
                </h3>
                <p className="text-ink-muted mt-3 flex-1 leading-relaxed">
                  {service.shortDescription}
                </p>

                {result ? (
                  // Accent bar drawn in CSS (::before) rather than an SVG icon,
                  // to keep the homepage DOM, and so hydration work, small.
                  <p className="border-hairline text-ink before:bg-action mt-7 flex items-start gap-3 border-t pt-5 text-sm font-semibold before:mt-1 before:h-3.5 before:w-1 before:shrink-0 before:rounded-full before:content-['']">
                    {result}
                  </p>
                ) : null}

                <span className="text-action group-hover:text-action-hover mt-6 inline-flex items-center gap-2 text-sm font-semibold">
                  Learn more
                  <ArrowRightIcon
                    width={16}
                    height={16}
                    className="transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-10 text-center">
        <Link
          href="/services"
          className="text-ink decoration-action hover:text-action focus-visible:outline-action rounded-sm text-sm font-semibold underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          View all services →
        </Link>
      </div>
    </Section>
  );
}
