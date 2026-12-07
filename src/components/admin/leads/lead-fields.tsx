import Link from "next/link";

import { Field, inputClass, selectClass } from "@/components/admin/ui/form";
import {
  CHANNEL_LABELS,
  MANUAL_CHANNEL_VALUES,
  CHANNEL_VALUES,
} from "@/lib/agency-admin/labels";
import type { LeadChannel } from "@/lib/models/inquiry";

/**
 * The contact fields shared by "Add lead" and "Edit details": name, email,
 * company, website, channel. Uncontrolled inputs; each shows its own error.
 */
export interface LeadFieldValues {
  name?: string;
  email?: string;
  company?: string;
  website?: string;
  channel?: LeadChannel;
}

export function LeadContactFields({
  idPrefix,
  values = {},
  errors = {},
  duplicateId,
  channelChoices = "manual",
}: {
  idPrefix: string;
  values?: LeadFieldValues;
  errors?: Record<string, string>;
  duplicateId?: string;
  /** "manual": only the channels staff pick by hand; "all": every channel (editing a form lead keeps "Website form"). */
  channelChoices?: "manual" | "all";
}) {
  const channels =
    channelChoices === "all" ? CHANNEL_VALUES : MANUAL_CHANNEL_VALUES;
  const id = (name: string) => `${idPrefix}-${name}`;
  const invalid = (name: string) => (errors[name] ? true : undefined);

  return (
    // Container query: two columns only when the card itself is wide enough (the lead page's sidebar isn't).
    <div className="@container">
      <div className="grid gap-4 @md:grid-cols-2">
        <Field label="Name" htmlFor={id("name")} error={errors.name}>
          <input
            id={id("name")}
            name="name"
            required
            maxLength={120}
            autoComplete="off"
            defaultValue={values.name}
            aria-invalid={invalid("name")}
            className={inputClass}
          />
        </Field>
        <Field
          label="Email"
          htmlFor={id("email")}
          error={
            errors.email ? (
              <>
                {errors.email}
                {duplicateId ? (
                  <>
                    {" "}
                    <Link
                      href={`/admin/leads/${duplicateId}`}
                      className="font-medium underline"
                    >
                      Open that lead
                    </Link>
                  </>
                ) : null}
              </>
            ) : undefined
          }
        >
          <input
            id={id("email")}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="off"
            defaultValue={values.email}
            aria-invalid={invalid("email")}
            className={inputClass}
          />
        </Field>
        <Field
          label="Company"
          htmlFor={id("company")}
          error={errors.company}
          hint="Optional"
        >
          <input
            id={id("company")}
            name="company"
            maxLength={160}
            autoComplete="off"
            defaultValue={values.company}
            aria-invalid={invalid("company")}
            className={inputClass}
          />
        </Field>
        <Field
          label="Website"
          htmlFor={id("website")}
          error={errors.website}
          hint="Optional, such as acme.com"
        >
          <input
            id={id("website")}
            name="website"
            maxLength={300}
            inputMode="url"
            autoComplete="off"
            defaultValue={values.website}
            aria-invalid={invalid("website")}
            className={inputClass}
          />
        </Field>
        <Field
          label="Channel"
          htmlFor={id("channel")}
          error={errors.channel}
          className="@md:col-span-2"
        >
          <select
            id={id("channel")}
            name="channel"
            required
            defaultValue={values.channel ?? ""}
            aria-invalid={invalid("channel")}
            className={selectClass}
          >
            <option value="" disabled>
              Where did this lead come from?
            </option>
            {channels.map((channel) => (
              <option key={channel} value={channel}>
                {CHANNEL_LABELS[channel]}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </div>
  );
}
