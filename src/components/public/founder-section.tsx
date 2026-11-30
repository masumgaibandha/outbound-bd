import Image from "next/image";

import founderAbout from "../../../public/images/founder/founder-about.png";
import { Container } from "@/components/public/container";
import { founderStats } from "@/components/public/founder-stats";
import { UpworkProofLink } from "@/components/public/upwork-proof-link";

/**
 * /about/founder top section: the wide founder-about photo first. From xl up
 * the page heading sits on the plain wall on the photo's left side; the
 * founder stands on the right, so nothing covers him. Below xl the heading
 * is in normal flow above the photo, full width.
 */
export function FounderSection() {
  return (
    <section className="border-hairline relative border-b pt-6 pb-12 sm:pt-8 sm:pb-16">
      <Container>
        <div className="relative">
          <div className="xl:absolute xl:top-14 xl:left-12 xl:z-10 xl:max-w-[24rem]">
            <p className="text-ink-muted text-xs font-semibold tracking-[0.18em] uppercase">
              Founder
            </p>
            <h1 className="font-heading text-ink mt-3 text-4xl tracking-tight sm:text-5xl">
              Abdullah Al Masum
            </h1>
            <p className="text-ink-muted mt-3 text-sm font-medium">
              Founder, Outbound BD, based in Bangladesh, serving B2B clients
              globally
            </p>
            <span className="border-ink/20 text-ink mt-4 inline-block rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wide uppercase">
              Upwork Top Rated
            </span>
          </div>

          <div className="border-hairline bg-surface relative mt-6 aspect-[3/2] overflow-hidden rounded-[1.75rem] border xl:mt-0 xl:aspect-[16/9]">
            <Image
              src={founderAbout}
              alt="Abdullah Al Masum, founder of Outbound BD"
              // Above the fold on every viewport, so it is the LCP element.
              preload
              fill
              sizes="(min-width: 1280px) 1216px, calc(100vw - 2.5rem)"
              className="object-cover object-top"
            />
          </div>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:gap-16">
          <div>
            <p className="text-ink-muted max-w-2xl leading-relaxed text-pretty">
              Abdullah has spent over a decade in B2B lead generation and
              cold email outreach, working hands-on across prospect
              research, email infrastructure, deliverability, campaign
              strategy, copywriting, campaign management, and reply
              handling. Outbound BD runs those same disciplines as one
              connected program for every client, rather than handing
              pieces of it off to separate freelancers or tools.
            </p>

            <div className="border-hairline bg-surface mt-6 max-w-2xl border p-5">
              <p className="text-ink-muted text-sm leading-relaxed">
                <span className="text-ink font-semibold">
                  A technical foundation, not just a marketing one.
                </span>{" "}
                A background in full-stack development supports the
                integrations, tracking, and scalable outbound systems behind
                every campaign, so infrastructure and reporting are built
                to hold up, not duct-taped together.
              </p>
            </div>
          </div>

          <div>
            <dl className="border-hairline grid grid-cols-3 gap-x-6 gap-y-4 border-t pt-5 lg:grid-cols-1 lg:gap-y-6">
              {founderStats.map((stat) => (
                <div key={stat.label}>
                  <dt className="font-heading text-ink text-3xl tracking-tight">
                    {stat.value}
                  </dt>
                  <dd className="text-ink-muted mt-1.5 text-sm leading-snug">
                    {stat.label}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-5">
              <UpworkProofLink />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
