import { MarketplaceLogo } from "@/components/public/marketplace-links";
import { QuotedText } from "@/components/public/quoted-text";
import type { Testimonial } from "@/components/public/testimonials-data";

export function TestimonialCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <figure className="card-static border-hairline bg-surface border p-7 md:flex md:h-full md:flex-col md:p-8">
      {/* Small and secondary to the review: the black platform logo. */}
      <MarketplaceLogo
        platform={testimonial.source}
        tone="black"
        alt={`Reviewed on ${testimonial.source}`}
        className="mb-4 block self-start"
      />
      {/*
       * The quote, not the caption's margin, absorbs a row's spare height.
       * A `md:mt-auto` caption collapsed to 0 in the taller card of each
       * row, leaving the last quote line flush against the divider.
       */}
      <blockquote className="text-ink leading-relaxed md:flex-1">
        <QuotedText quote={testimonial.quote} tone="light" />
      </blockquote>
      <figcaption className="border-hairline mt-6 border-t pt-5">
        <span className="text-ink block text-sm font-medium">
          Verified {testimonial.source} review
        </span>
        {/*
         * Reserve two lines' worth of height for the context label only in
         * the md range (768–1023px) where the two-column layout is narrow
         * enough for longer labels to wrap — that's what was pushing one
         * card's divider out of alignment with its row partner. Reset to
         * natural height at lg+, where the wider column never wraps.
         */}
        <span className="text-ink-muted mt-1 block text-sm md:min-h-10 lg:min-h-0">
          {testimonial.context}
        </span>
      </figcaption>
    </figure>
  );
}
