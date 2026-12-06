import Link from "next/link";

import { DarkTestimonialCard } from "@/components/public/dark-testimonial-card";
import { HOME_TESTIMONIALS } from "@/components/public/home-copy";
import { SectionHeading } from "@/components/public/section-heading";
import { Section } from "@/components/public/section";
import type { Testimonial } from "@/components/public/testimonials-data";
import { pickTestimonials } from "@/lib/site-content/testimonials";

/**
 * The three featured reviews (homepage and founder page), in HOME_TESTIMONIALS
 * order, from the visible testimonials the page read from the content store.
 * A hidden one is simply left out.
 */
export function getFeaturedTestimonials(testimonials: readonly Testimonial[]): Testimonial[] {
  return pickTestimonials(testimonials, HOME_TESTIMONIALS.ids);
}

export function TestimonialsSection({ testimonials }: { testimonials: readonly Testimonial[] }) {
  const featured = getFeaturedTestimonials(testimonials);

  return (
    <Section id="testimonials" tone="dark" labelledBy="testimonials-heading" className="dot-grid">
      <div id="testimonials-heading">
        <SectionHeading
          eyebrow={HOME_TESTIMONIALS.eyebrow}
          title={HOME_TESTIMONIALS.heading}
          align="left"
          tone="canvas"
          size="lg"
        />
      </div>
      <p className="text-on-dark-muted mt-6 max-w-prose text-base leading-relaxed text-pretty md:text-lg">
        {HOME_TESTIMONIALS.subtext}
      </p>

      <ul className="mt-14 grid gap-5 lg:grid-cols-3">
        {featured.map((testimonial) => (
          <li key={testimonial.id} data-reveal>
            <DarkTestimonialCard testimonial={testimonial} />
          </li>
        ))}
      </ul>

      <div className="mt-10">
        <Link
          href="/testimonials"
          className="text-on-dark decoration-action-dark hover:text-action-dark focus-visible:outline-action-dark rounded-sm text-sm font-semibold underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Read all testimonials →
        </Link>
      </div>
    </Section>
  );
}
