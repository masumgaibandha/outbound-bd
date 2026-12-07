"use client";

import { useState } from "react";

import { LeadDetailsForm } from "@/components/admin/leads/lead-details-form";
import type { LeadFieldValues } from "@/components/admin/leads/lead-fields";
import { adminButtonClass } from "@/components/admin/ui/button";

/** "Edit details" button that swaps in the edit form, so the contact card reads as plain facts until you need to change one. */
export function LeadDetailsEditor({ id, values }: { id: string; values: LeadFieldValues }) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className={adminButtonClass({ variant: "secondary", size: "sm" })}>
        Edit details
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <LeadDetailsForm id={id} values={values} />
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="self-start text-xs font-medium text-ink-muted hover:text-ink"
      >
        Close editor
      </button>
    </div>
  );
}
