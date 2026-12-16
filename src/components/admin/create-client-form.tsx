"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";

import {
  createClientAction,
  type ClientActionResult,
} from "@/app/admin/(panel)/clients/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import { useSubmitKeepingValues } from "@/components/admin/ui/use-submit-keeping-values";
import {
  Field,
  FormMessage,
  SaveBar,
  inputClass,
  selectClass,
} from "@/components/admin/ui/form";
import { CLIENT_PLAN_LABELS } from "@/lib/agency-admin/clients-labels";
import {
  CLIENT_PLAN_VALUES,
  type ClientPlan,
} from "@/lib/agency-admin/clients-validation";
import type { SuggestedMonthlyCents } from "@/lib/agency-admin/suggested-monthly-price";

const initialState: ClientActionResult = { ok: true, message: "" };

/** The suggested price is a convenience DEFAULT for the monthly-amount field — the operator can still type any agreed price over it, since the actual client relationship may differ from the public rate card. `CUSTOM` has no catalog counterpart. */
function suggestedMonthlyDollars(
  plan: ClientPlan,
  suggested: SuggestedMonthlyCents,
): string {
  const cents = suggested[plan];
  if (cents === undefined) return "";
  return (cents / 100).toFixed(2);
}

export interface CreateClientFormProps {
  /** `null` for the standalone "Add client" form; a lead id for the WON-lead conversion form. */
  sourceInquiryId: string | null;
  /** Monthly price per plan from the live pricing content (see `suggestedMonthlyCentsByPlan`). */
  suggestedMonthlyCents: SuggestedMonthlyCents;
  defaultName?: string;
  defaultCompany?: string;
  defaultEmail?: string;
  defaultWebsite?: string;
  /** Standalone `/admin/clients/new` navigates to the new client on success; the lead-embedded form stays put and shows an inline link instead (the lead page itself also picks up the link on its next render via `revalidatePath`). */
  navigateOnSuccess?: boolean;
}

export function CreateClientForm({
  sourceInquiryId,
  suggestedMonthlyCents,
  defaultName = "",
  defaultCompany = "",
  defaultEmail = "",
  defaultWebsite = "",
  navigateOnSuccess = false,
}: CreateClientFormProps) {
  const [state, formAction] = useActionState(
    createClientAction.bind(null, sourceInquiryId),
    initialState,
  );
  // A refused save keeps what was typed and shows each problem under its field.
  const { onSubmit, isPending } = useSubmitKeepingValues(formAction);
  const errors = state.fieldErrors ?? {};
  const router = useRouter();
  const [monthlyAmount, setMonthlyAmount] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const idPrefix = `client${useId().replace(/:/g, "")}`;

  useEffect(() => {
    if (state.ok && state.clientId && navigateOnSuccess) {
      router.push(`/admin/clients/${state.clientId}`);
    }
  }, [state.ok, state.clientId, navigateOnSuccess, router]);

  if (state.ok && state.clientId && !navigateOnSuccess) {
    return (
      <p className="text-sm font-medium text-success">
        {state.message}{" "}
        <Link
          href={`/admin/clients/${state.clientId}`}
          className="text-action hover:underline"
        >
          View client &rarr;
        </Link>
      </p>
    );
  }

  const id = (name: string) => `${idPrefix}-${name}`;

  // One column everywhere: the standalone page and the lead page's rail.
  return (
    <div>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        className="flex flex-col gap-4"
      >
        <Field label="Name" htmlFor={id("name")} error={errors.name}>
          <input
            id={id("name")}
            type="text"
            name="name"
          aria-invalid={errors.name ? true : undefined}
            required
            defaultValue={defaultName}
            className={inputClass}
          />
        </Field>
        <Field label="Company or agency name" htmlFor={id("company")} error={errors.company}>
          <input
            id={id("company")}
            type="text"
            name="company"
          aria-invalid={errors.company ? true : undefined}
            required
            defaultValue={defaultCompany}
            className={inputClass}
          />
        </Field>
        <Field label="Email" htmlFor={id("email")} error={errors.email}>
          <input
            id={id("email")}
            type="email"
            name="email"
          aria-invalid={errors.email ? true : undefined}
            required
            defaultValue={defaultEmail}
            className={inputClass}
          />
        </Field>
        <Field label="Website" htmlFor={id("website")} error={errors.website}>
          <input
            id={id("website")}
            type="text"
            name="website"
          aria-invalid={errors.website ? true : undefined}
            required
            defaultValue={defaultWebsite}
            className={inputClass}
          />
        </Field>
        <Field label="Plan" htmlFor={id("plan")} error={errors.plan}>
          <select
            id={id("plan")}
            name="plan"
          aria-invalid={errors.plan ? true : undefined}
            required
            defaultValue=""
            onChange={(event) =>
              setMonthlyAmount(
                suggestedMonthlyDollars(
                  event.target.value as ClientPlan,
                  suggestedMonthlyCents,
                ),
              )
            }
            className={selectClass}
          >
            <option value="" disabled>
              Select a plan
            </option>
            {CLIENT_PLAN_VALUES.map((plan) => (
              <option key={plan} value={plan}>
                {CLIENT_PLAN_LABELS[plan]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Monthly amount (USD)"
          htmlFor={id("monthly")}
          hint="Filled from the plan's price; type the agreed amount."
         error={errors.monthlyAmountCents}>
          <input
            id={id("monthly")}
            type="number"
            name="monthlyAmountCents"
          aria-invalid={errors.monthlyAmountCents ? true : undefined}
            required
            min="0.01"
            step="0.01"
            value={monthlyAmount}
            onChange={(event) => setMonthlyAmount(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Setup amount (USD, optional)" htmlFor={id("setup")} error={errors.setupAmountCents}>
          <input
            id={id("setup")}
            type="number"
            name="setupAmountCents"
          aria-invalid={errors.setupAmountCents ? true : undefined}
            min="0"
            step="0.01"
            className={inputClass}
          />
        </Field>
        <Field
          label="Billing day of month (1 to 28)"
          htmlFor={id("billing-day")}
         error={errors.billingDayOfMonth}>
          <input
            id={id("billing-day")}
            type="number"
            name="billingDayOfMonth"
          aria-invalid={errors.billingDayOfMonth ? true : undefined}
            required
            min="1"
            max="28"
            step="1"
            defaultValue="1"
            className={inputClass}
          />
        </Field>
        <Field label="Start date" htmlFor={id("start")} error={errors.startDate}>
          <input
            id={id("start")}
            type="date"
            name="startDate"
          aria-invalid={errors.startDate ? true : undefined}
            required
            defaultValue={new Date().toISOString().slice(0, 10)}
            className={inputClass}
          />
        </Field>

        {navigateOnSuccess ? (
          <SaveBar message={!state.ok ? <FormMessage ok={false} message={state.message} /> : null}>
            <Link href="/admin/clients" className={adminButtonClass({ variant: "ghost" })}>
              Cancel
            </Link>
            <button type="submit" disabled={isPending} className={adminButtonClass()}>
              {isPending ? "Creating…" : "Create client"}
            </button>
          </SaveBar>
        ) : (
          <div className="flex flex-wrap items-center gap-3 border-t border-hairline pt-4">
            <button type="submit" disabled={isPending} className={adminButtonClass()}>
              {isPending ? "Creating…" : "Create client"}
            </button>
            {!state.ok ? <FormMessage ok={false} message={state.message} /> : null}
          </div>
        )}
      </form>
    </div>
  );
}
