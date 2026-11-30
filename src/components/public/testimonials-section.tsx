import Link from "next/link";

import { HOME_TESTIMONIALS } from "@/components/public/home-copy";
import { MarketplaceLogo } from "@/components/public/marketplace-links";
import { SectionHeading } from "@/components/public/section-heading";
import { Section } from "@/components/public/section";
import { testimonials, type Testimonial } from "@/components/public/testimonials-data";

/**
 * Homepage-only dark testimonial card, styled to match the Results cards.
 * /testimonials, /results and /agencies keep the shared light
 * TestimonialCard. Stars render only when the source rating is recorded
 * (see `rating` in testimonials-data.ts), never by default.
 */
function HomeTestimonialCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <figure className="border-on-dark/10 bg-on-dark/[0.04] flex h-full flex-col rounded-2xl border p-7 md:p-8">
      <div className="flex items-start justify-between gap-4">
        <span
          aria-hidden="true"
          className="font-heading text-action-dark -mt-2 text-7xl leading-none font-bold"
        >
          &ldquo;
        </span>
        {testimonial.rating === 5 ? (
          <span
            role="img"
            aria-label="Rated 5 out of 5 stars"
            className="text-action-dark text-base tracking-[0.15em]"
          >
            ★★★★★
          </span>
        ) : null}
      </div>
      {/* The quote absorbs spare row height, so the caption keeps its gap. */}
      <blockquote className="text-on-dark mt-2 flex-1 leading-relaxed">
        <p>{testimonial.quote}</p>
      </blockquote>
      <figcaption className="border-on-dark/10 mt-6 border-t pt-5">
        <span className="text-on-dark flex items-center gap-2 text-sm font-semibold">
          <MarketplaceLogo platform={testimonial.source} tone="white" />
          Verified {testimonial.source} review
        </span>
        <span className="text-on-dark-muted mt-1 block text-sm">{testimonial.context}</span>
      </figcaption>
    </figure>
  );
}

export function TestimonialsSection() {
  const featured = HOME_TESTIMONIALS.ids
    .map((id) => testimonials.find((testimonial) => testimonial.id === id))
    .filter((testimonial): testimonial is Testimonial => testimonial !== undefined);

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
            <HomeTestimonialCard testimonial={testimonial} />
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
