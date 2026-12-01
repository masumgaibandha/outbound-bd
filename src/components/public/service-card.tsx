import Link from "next/link";
import type { ComponentType, SVGProps } from "react";

import {
  ArrowRightIcon,
  InboxIcon,
  MailIcon,
  MessageIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/public/icons";
import type { ServiceDefinition, ServiceSlug } from "@/components/public/services-data";

export const SERVICE_ICONS: Record<ServiceSlug, ComponentType<SVGProps<SVGSVGElement>>> = {
  "cold-email-outreach": MailIcon,
  "lead-generation": UsersIcon,
  "email-infrastructure": ShieldIcon,
  "email-deliverability": InboxIcon,
  "linkedin-outreach": MessageIcon,
};

type ServiceCardProps = {
  service: ServiceDefinition;
  /** 1-based position, shown as the large faded number. */
  number: number;
  /** Heading level of the card title, so it nests correctly on each page. */
  headingLevel?: "h2" | "h3";
};

/**
 * One service as a whole-card link: icon, number, title, short description,
 * one evidence-backed result line and "Learn more". Shared by the homepage
 * services grid and /services.
 */
export function ServiceCard({ service, number, headingLevel: Heading = "h3" }: ServiceCardProps) {
  const Icon = SERVICE_ICONS[service.slug];
  return (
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
          {String(number).padStart(2, "0")}
        </span>
      </div>

      <Heading className="font-heading text-ink mt-8 text-2xl leading-tight font-bold tracking-tight md:text-3xl">
        {service.navLabel}
      </Heading>
      <p className="text-ink-muted mt-3 flex-1 leading-relaxed">{service.shortDescription}</p>

      {/* Accent bar drawn in CSS (::before) rather than an SVG icon, to keep
          the homepage DOM, and so hydration work, small. */}
      <p className="border-hairline text-ink before:bg-action mt-7 flex items-start gap-3 border-t pt-5 text-sm font-semibold before:mt-1 before:h-3.5 before:w-1 before:shrink-0 before:rounded-full before:content-['']">
        {service.resultLine}
      </p>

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
  );
}
