import { Container } from "@/components/public/container";

/** /about hero on plain canvas, like the homepage and /results. */
export function AboutHero() {
  return (
    <section className="border-hairline border-b">
      <Container className="max-w-3xl pt-16 pb-16 text-center sm:pt-20 sm:pb-20">
        <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
          <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
          About Outbound BD
        </p>
        <h1 className="font-heading text-ink type-hero mt-6 text-balance">
          Founder-led outbound, run as one accountable system
        </h1>
        <p className="text-ink-muted mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty">
          Cold email and LinkedIn outreach for B2B teams, with one person
          accountable for every part of it.
        </p>
      </Container>
    </section>
  );
}
