import Image from "next/image";

import founderAbout from "../../../public/images/founder/founder-about.png";
import { Container } from "@/components/public/container";
import { FiverrBadge, UpworkJobSuccessBadge, UpworkTopRatedBadge } from "@/components/public/marketplace-links";
import {
  type FounderStatsContent,
  fiverrBadgeLabel,
  upworkJobSuccessLabel,
  upworkStatusLabel,
} from "@/lib/site-content/founder-stats";

/**
 * /about/founder hero: the wide founder-about photo first. From xl up
 * the page heading sits on the plain wall on the photo's left side; the
 * founder stands on the right, so nothing covers him. Below xl the heading
 * is in normal flow above the photo, full width. The story, stats and the
 * rest of the page follow as their own sections (see the page file).
 */
export function FounderSection({ stats }: { stats: FounderStatsContent }) {
  return (
    <section className="relative pt-6 pb-4 sm:pt-8 sm:pb-6">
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
            <div className="mt-4 flex flex-wrap gap-2">
              <UpworkTopRatedBadge label={upworkStatusLabel(stats)} href={stats.upworkProfileUrl} />
              <UpworkJobSuccessBadge label={upworkJobSuccessLabel(stats)} href={stats.upworkProfileUrl} />
              <FiverrBadge label={fiverrBadgeLabel(stats)} href={stats.fiverrProfileUrl} />
            </div>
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
      </Container>
    </section>
  );
}
