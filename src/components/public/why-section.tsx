import {
  ChartIcon,
  LockIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/public/icons";
import { SectionHeading } from "@/components/public/section-heading";
import { Section } from "@/components/public/section";

const PRINCIPLES = [
  {
    icon: ShieldIcon,
    title: "Deliverability first",
    description:
      "Dedicated domains and mailboxes for every client, warmed up and monitored continuously. Your sender reputation is never shared.",
  },
  {
    icon: UsersIcon,
    title: "A senior operator, not a junior VA",
    description:
      "Every account is run by an experienced outbound operator who learns your market, not a rotating cast of contractors.",
  },
  {
    icon: ChartIcon,
    title: "Plain-English reporting",
    description:
      "A weekly readout of sends, replies and booked meetings. No vanity metrics and no black-box dashboards.",
  },
  {
    icon: LockIcon,
    title: "Compliance built in",
    description:
      "Sequences follow GDPR and CAN-SPAM requirements from the first draft, not bolted on after a complaint.",
  },
] as const;

/** /about principles: four designed cards in a 2x2 grid. */
export function WhySection() {
  return (
    <Section tone="canvasAlt" labelledBy="why-heading">
      <div id="why-heading">
        <SectionHeading
          eyebrow="How we work"
          title="Built to be the outbound partner you don't have to manage"
          align="left"
        />
      </div>

      <ul className="mt-12 grid gap-5 md:grid-cols-2">
        {PRINCIPLES.map(({ icon: Icon, title, description }) => (
          <li
            key={title}
            data-reveal
            className="card-static border-hairline bg-surface flex flex-col rounded-2xl border p-7 md:p-8"
          >
            <span aria-hidden="true" className="bg-action text-on-dark grid size-11 place-items-center rounded-xl">
              <Icon width={20} height={20} />
            </span>
            <h3 className="font-heading text-ink mt-6 text-xl leading-snug font-bold tracking-tight">{title}</h3>
            <p className="text-ink-muted mt-2 leading-relaxed">{description}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
