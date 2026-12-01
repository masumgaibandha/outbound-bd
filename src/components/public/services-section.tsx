import Link from "next/link";

import { HOME_SERVICES } from "@/components/public/home-copy";
import { ServiceCard } from "@/components/public/service-card";
import { SectionHeading } from "@/components/public/section-heading";
import { Section } from "@/components/public/section";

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
        {HOME_SERVICES.map((service, index) => (
          <li key={service.slug} data-reveal>
            <ServiceCard service={service} number={index + 1} />
          </li>
        ))}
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
