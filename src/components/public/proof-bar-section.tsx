import { HOME_PROOF_BAR } from "@/components/public/home-copy";
import { ArrowUpRightIcon } from "@/components/public/icons";
import { EXTERNAL_LINK_PROPS, UPWORK_PROFILE_URL } from "@/components/public/site-config";

/**
 * Proof bar directly under the hero: the sending and data tools campaigns
 * run on, as plain monochrome text wordmarks (no third-party logo files are
 * shipped or downloaded), plus the founder's marketplace badges.
 */
export function ProofBarSection() {
  return (
    <section
      id="tools"
      aria-labelledby="tools-heading"
      className="border-hairline bg-surface border-y py-8 md:py-10"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 md:px-10 lg:flex-row lg:items-center lg:gap-10">
        {/* A <p>, not a heading: globals.css styles h1-h4 in the serif face
            unlayered, which no utility class can override. It still names
            the section through aria-labelledby. */}
        <p
          id="tools-heading"
          className="text-ink shrink-0 text-xs font-semibold tracking-[0.18em] uppercase lg:max-w-[10rem]"
        >
          {HOME_PROOF_BAR.label}
        </p>

        <ul className="flex flex-1 flex-wrap items-center gap-x-7 gap-y-3 md:gap-x-9">
          {HOME_PROOF_BAR.tools.map((tool) => (
            <li
              key={tool}
              className="text-ink-muted text-base font-semibold tracking-tight whitespace-nowrap md:text-lg"
            >
              {tool}
            </li>
          ))}
        </ul>

        <ul className="flex shrink-0 flex-wrap items-center gap-2.5" aria-label="Marketplace badges">
          <li>
            <a
              href={UPWORK_PROFILE_URL}
              {...EXTERNAL_LINK_PROPS}
              className="bg-ink text-on-dark hover:bg-action focus-visible:outline-action inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span aria-hidden="true" className="bg-action-dark size-2 rounded-full" />
              {HOME_PROOF_BAR.badges.upwork}
              <ArrowUpRightIcon width={14} height={14} aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
          <li className="border-ink text-ink inline-flex items-center rounded-full border px-4 py-2 text-sm font-semibold">
            {HOME_PROOF_BAR.badges.fiverr}
          </li>
        </ul>
      </div>
    </section>
  );
}
