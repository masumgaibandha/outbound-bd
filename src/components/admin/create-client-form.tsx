"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";

import {
  createClientAction,
  type ClientActionResult,
} from "@/app/admin/(panel)/clients/actions";
import { adminButtonClass } from "@/components/admin/ui/button";
import {
  Field,
  FormMessage,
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
  const [state, formAction, isPending] = useActionState(
    createClientAction.bind(null, sourceInquiryId),
    initialState,
  );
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

  // Container query: two columns only when the card is wide enough (the lead page's sidebar isn't).
  return (
    <div className="@container">
      <form
        ref={formRef}
        action={formAction}
        className="grid grid-cols-1 gap-4 @lg:grid-cols-2"
      >
        <Field label="Name" htmlFor={id("name")}>
          <input
            id={id("name")}
            type="text"
            name="name"
            required
            defaultValue={defaultName}
            className={inputClass}
          />
        </Field>
        <Field label="Company or agency name" htmlFor={id("company")}>
          <input
            id={id("company")}
            type="text"
            name="company"
            required
            defaultValue={defaultCompany}
            className={inputClass}
          />
        </Field>
        <Field label="Email" htmlFor={id("email")}>
          <input
            id={id("email")}
            type="email"
            name="email"
            required
            defaultValue={defaultEmail}
            className={inputClass}
          />
        </Field>
        <Field label="Website" htmlFor={id("website")}>
          <input
            id={id("website")}
            type="text"
            name="website"
            required
            defaultValue={defaultWebsite}
            className={inputClass}
          />
        </Field>
        <Field label="Plan" htmlFor={id("plan")}>
          <select
            id={id("plan")}
            name="plan"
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
        >
          <input
            id={id("monthly")}
            type="number"
            name="monthlyAmountCents"
            required
            min="0.01"
            step="0.01"
            value={monthlyAmount}
            onChange={(event) => setMonthlyAmount(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Setup amount (USD, optional)" htmlFor={id("setup")}>
          <input
            id={id("setup")}
            type="number"
            name="setupAmountCents"
            min="0"
            step="0.01"
            className={inputClass}
          />
        </Field>
        <Field
          label="Billing day of month (1 to 28)"
          htmlFor={id("billing-day")}
        >
          <input
            id={id("billing-day")}
            type="number"
            name="billingDayOfMonth"
            required
            min="1"
            max="28"
            step="1"
            defaultValue="1"
            className={inputClass}
          />
        </Field>
        <Field label="Start date" htmlFor={id("start")}>
          <input
            id={id("start")}
            type="date"
            name="startDate"
            required
            defaultValue={new Date().toISOString().slice(0, 10)}
            className={inputClass}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-3 @lg:col-span-2">
          <button
            type="submit"
            disabled={isPending}
            className={adminButtonClass()}
          >
            {isPending ? "Creating…" : "Create client"}
          </button>
          {!state.ok ? (
            <FormMessage ok={false} message={state.message} />
          ) : null}
        </div>
      </form>
    </div>
  );
}
