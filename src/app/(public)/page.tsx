import type { Metadata } from "next";

import { CampaignEvidencePreviewSection } from "@/components/public/campaign-evidence-preview-section";
import { FinalCtaSection } from "@/components/public/final-cta-section";
import { HeroSection } from "@/components/public/hero-section";
import { HomeWhyFailsSection } from "@/components/public/home-why-fails-section";
import { PricingTeaserSection } from "@/components/public/pricing-teaser-section";
import { ProcessSection } from "@/components/public/process-section";
import { ServicesSection } from "@/components/public/services-section";
import { TestimonialsSection } from "@/components/public/testimonials-section";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ServicesSection />
      <HomeWhyFailsSection />
      <CampaignEvidencePreviewSection />
      <ProcessSection compact />
      <TestimonialsSection />
      <PricingTeaserSection />
      <FinalCtaSection />
    </>
  );
}
