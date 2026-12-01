import { MarketplaceLogo } from "@/components/public/marketplace-links";
import type { Testimonial } from "@/components/public/testimonials-data";

/**
 * Dark testimonial card for the Ink bands (homepage and /results), styled
 * to match the Results cards. /testimonials and /agencies keep the shared
 * light TestimonialCard. Stars render only when the source rating is recorded
 * (see `rating` in testimonials-data.ts), never by default.
 */
export function DarkTestimonialCard({ testimonial }: { testimonial: Testimonial }) {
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
