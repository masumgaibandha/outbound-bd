import type { Metadata } from "next";

import { FinalCtaSection } from "@/components/public/final-cta-section";
import { HeroSection } from "@/components/public/hero-section";
import { HOME_FINAL_CTA } from "@/components/public/home-copy";
import { HomeDeliverabilityCheckSection } from "@/components/public/home-deliverability-check-section";
import { HomeResultsSection } from "@/components/public/home-results-section";
import { HomeWhyFailsSection } from "@/components/public/home-why-fails-section";
import { PricingTeaserSection } from "@/components/public/pricing-teaser-section";
import { ProcessSection } from "@/components/public/process-section";
import { ProofBarSection } from "@/components/public/proof-bar-section";
import { ServicesSection } from "@/components/public/services-section";
import { TestimonialsSection } from "@/components/public/testimonials-section";
import { getSiteContent } from "@/lib/site-content/get-site-content";
import { resolvePricing } from "@/lib/site-content/pricing";
import { visibleTestimonials } from "@/lib/site-content/testimonials";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// "Old way vs our way" (#why-cold-email-fails) is followed directly by the
// three-step "How it works" (#process).
// Light and dark bands alternate from Results down: Results, Testimonials
// and the final CTA are full-width dark Ink bands with a dot-grid texture.
export default async function HomePage() {
  const [stats, testimonials, pricing] = await Promise.all([
    getSiteContent("founder-stats"),
    getSiteContent("testimonials"),
    getSiteContent("pricing"),
  ]);

  return (
    <>
      <HeroSection stats={stats} />
      <ProofBarSection stats={stats} />
      <HomeDeliverabilityCheckSection />
      <ServicesSection />
      <HomeWhyFailsSection />
      <ProcessSection />
      <HomeResultsSection />
      <TestimonialsSection testimonials={visibleTestimonials(testimonials)} />
      <PricingTeaserSection plans={resolvePricing(pricing).managedPlans} />
      <FinalCtaSection heading={HOME_FINAL_CTA.heading} showSecondary={false} emphasis />
    </>
  );
}
