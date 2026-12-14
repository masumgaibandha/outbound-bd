import { HOME_WHY_FAILS } from "@/components/public/home-copy";
import { CheckIcon, XIcon } from "@/components/public/icons";
import { Section } from "@/components/public/section";
import { SectionHeading } from "@/components/public/section-heading";

/**
 * "Old way vs our way": two columns side by side from `md`, stacked on
 * mobile. The old way is a quiet, muted card; our way is the white card
 * with the terracotta border, so the eye lands on it second and stays.
 */
export function HomeWhyFailsSection() {
  const { oldWay, ourWay } = HOME_WHY_FAILS;

  return (
    <Section id="why-cold-email-fails" tone="canvasAlt" labelledBy="why-fails-heading">
      <div id="why-fails-heading">
        <SectionHeading eyebrow={HOME_WHY_FAILS.eyebrow} title={HOME_WHY_FAILS.heading} size="lg" />
      </div>

      <div className="mx-auto mt-14 grid max-w-5xl grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
        <div className="border-hairline bg-canvas rounded-[1.5rem] border p-7 sm:p-9" data-reveal>
          <h3 className="text-ink-muted text-xs font-semibold tracking-[0.18em] uppercase">{oldWay.label}</h3>
          <ul className="mt-6 space-y-5">
            {oldWay.items.map((item) => (
              <li key={item} className="flex items-start gap-3.5">
                <span
                  aria-hidden="true"
                  className="bg-ink/[0.06] text-ink-muted mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full"
                >
                  <XIcon width={14} height={14} />
                </span>
                <span className="text-ink-muted text-base leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="border-action bg-surface rounded-[1.5rem] border-2 p-7 shadow-[0_24px_60px_-32px_rgb(180_70_42/0.35)] sm:p-9"
          data-reveal
        >
          <h3 className="text-action text-xs font-semibold tracking-[0.18em] uppercase">{ourWay.label}</h3>
          <ul className="mt-6 space-y-5">
            {ourWay.items.map((item) => (
              <li key={item} className="flex items-start gap-3.5">
                <span
                  aria-hidden="true"
                  className="bg-action mt-0.5 text-white inline-flex size-7 shrink-0 items-center justify-center rounded-full"
                >
                  <CheckIcon width={15} height={15} />
                </span>
                <span className="text-ink text-base leading-relaxed font-medium">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
