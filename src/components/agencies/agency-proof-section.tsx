import { AgencyFeaturedEvidence } from "@/components/agencies/agency-featured-evidence";
import { campaignEvidence, type CampaignEvidenceItem } from "@/components/public/campaign-evidence-data";
import { DOLLAR_VALUES_NOTE } from "@/components/public/result-cards-data";
import { Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";
import { TestimonialCard } from "@/components/public/testimonial-card";
import type { Testimonial } from "@/components/public/testimonials-data";

export const AGENCY_EVIDENCE_ID = "instantly-2025-08-05";

// The Instantly campaign-performance screenshot with its shared one-line
// factual caption, the same one /results and the homepage show.
const sourceEvidence = campaignEvidence.find((item) => item.id === AGENCY_EVIDENCE_ID);
if (!sourceEvidence) {
  throw new Error(`Campaign evidence "${AGENCY_EVIDENCE_ID}" not found`);
}
const evidence: CampaignEvidenceItem = sourceEvidence;

// Two existing, verified testimonials most relevant to an agency audience:
// multi-domain/multi-client setup, and inbox-health/open-rate numbers.
// Transcribed verbatim in testimonials-data.ts; nothing reworded here.
// Shown in the saved order; a hidden one is left out.
export const AGENCY_FEATURED_TESTIMONIAL_IDS = ["upwork-multiple-domains", "upwork-cold-email-campaigns"];

/** `testimonials`: the visible testimonials the page read from the content store. */
export function AgencyProofSection({ testimonials }: { testimonials: readonly Testimonial[] }) {
  const featuredTestimonials = testimonials.filter((testimonial) => AGENCY_FEATURED_TESTIMONIAL_IDS.includes(testimonial.id));

  return (
    <Section tone="canvas" labelledBy="agency-proof-heading">
      <div id="agency-proof-heading">
        <SectionHeading title="Real campaigns, real numbers" />
      </div>

      {/* One column and a larger quote size for readability. The shared
          TestimonialCard leaves the quote's font size to inherit, so the
          wrapper sets it without touching the card itself. */}
      <div className="mx-auto mt-12 grid max-w-3xl grid-cols-1 gap-6 md:text-lg">
        {featuredTestimonials.map((testimonial) => (
          <TestimonialCard key={testimonial.id} testimonial={testimonial} />
        ))}
      </div>

      <div className="mt-14">
        <AgencyFeaturedEvidence item={evidence} />
        <p data-testid="agency-dollar-note" className="text-ink-muted mt-2 text-center text-xs md:text-sm">
          {DOLLAR_VALUES_NOTE}
        </p>
      </div>
    </Section>
  );
}
