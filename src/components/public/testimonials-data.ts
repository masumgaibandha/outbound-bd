/**
 * Every quote here is transcribed verbatim from real Upwork/Fiverr review
 * screenshots (source: masumdev.com's design reference, itself sourced from
 * the founder's actual client feedback) — nothing here is invented or
 * paraphrased. Client names are withheld because the source reviews redact
 * them; do not add names that aren't in the source.
 *
 * These are the founder's individual freelance track record, not Outbound
 * BD campaign case studies (Outbound BD is a newer agency identity — see
 * /results for agency-level case studies, which will populate as real,
 * client-approved engagements complete). Attribution is worded to reflect
 * that honestly, per explicit instruction: "Verified client feedback from
 * Abdullah Al Masum" — never implied to be an Outbound BD engagement.
 */
export type Testimonial = {
  id: string;
  quote: string;
  context: string;
  source: "Upwork" | "Fiverr";
  /**
   * Star rating, set ONLY where the source review shows it (the screenshots
   * src/assets/results/upwork_Feedback_2.png, fiverr_review.png, or the live
   * fiverr.com/expertlead profile, checked 2026-12-07). Leave it
   * unset for any review whose rating hasn't been checked; never guess.
   */
  rating?: 5;
};

export const testimonialsIntro = {
  eyebrow: "Client Feedback",
  title: "Verified client feedback from Abdullah Al Masum",
  description:
    "Founder Abdullah Al Masum's individual track record on cold email campaigns, deliverability, and outreach infrastructure, transcribed verbatim from real Upwork and Fiverr reviews.",
} as const;

export const testimonials: readonly Testimonial[] = [
  {
    id: "upwork-cold-email-campaigns",
    quote:
      "Great freelancer. Excellent work on cold email campaigns. We had 60 inboxes and all of them had a 95%+ health score, and over a 50% open rate. Very good!",
    context: "Cold Email Campaigns",
    source: "Upwork",
    rating: 5, // 5.0 in upwork_Feedback_2.png
  },
  {
    id: "fiverr-technical-detail",
    quote:
      "Masum was very good to work with. He provided us with many technical details we could not have received without his knowledge and experience. I probably asked more questions than the average customer and he was always professional and very responsive. I would definitely recommend him and work with him again.",
    context: "Cold Email Infrastructure",
    source: "Fiverr",
    rating: 5, // 5 stars on fiverr.com/expertlead (United States), checked 2026-12-07
  },
  {
    id: "upwork-multiple-domains",
    quote:
      "Masum was a pleasure to work with -- we had the challenging task of establishing multiple domains for cold outreach for a SaaS startup and Masum handled everything, including gathering leads, setting up the platform (Instantly), and managing the outreach. Hit some snafus with deliverability.. the only downside, but not preventable. Overall he was a pleasure to work with.",
    context: "Instantly.AI Setup & Email Outreach Optimization",
    source: "Upwork",
  },
  {
    id: "fiverr-repeat-client",
    quote:
      "Excellent experience working together. Communication was clear, delivery was on time, and the quality of work met expectations. Professional, responsive, and easy to collaborate with. Would recommend and work together again.",
    context: "Repeat Client · Cold Emails",
    source: "Fiverr",
    rating: 5, // 5 stars in fiverr_review.png and on fiverr.com/expertlead (United States)
  },
  {
    id: "upwork-sixth-project",
    quote: "This is out 6th project with Masum. Great work and responsiveness as always",
    context: "AI Email Campaign Specialist · Saleshandy / Instantly",
    source: "Upwork",
    rating: 5, // 5.0 in upwork_Feedback_2.png
  },
  {
    id: "fiverr-amazing-as-always",
    quote:
      "Amazing as always. really wants to help, always available to make changes. highly recommend.",
    context: "Repeat Client · Cold Emails",
    source: "Fiverr",
  },
  // Added 2026-12-07. Each quote checked word for word against
  // fiverr.com/expertlead on that date, 5 stars each. The apostrophes are
  // the curly ones Fiverr shows.
  {
    id: "fiverr-campaigns-live-quickly",
    quote:
      "Excellent work! He clearly knows his stuff and guided me through every step. The setup was smooth and efficient. My campaigns were live quickly, and results followed soon after.",
    context: "Cold Emails · United States",
    source: "Fiverr",
    rating: 5,
  },
  {
    id: "fiverr-best-sellers",
    quote:
      "He delivered exactly what we needed. The entire experience was smooth and professional. Truly one of the best sellers we’ve worked with on Fiverr. Will definitely come back again.",
    context: "Cold Emails · United Kingdom",
    source: "Fiverr",
    rating: 5,
  },
  {
    id: "fiverr-on-time-real-skill",
    quote:
      "Masum was great to work with. He communicated clearly, delivered everything on time, and showed real skill in his work. We’re happy with the results and hope to work again soon.",
    context: "Cold Emails · United States",
    source: "Fiverr",
    rating: 5,
  },
];
