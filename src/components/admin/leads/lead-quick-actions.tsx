"use client";

import Link from "next/link";

import { adminButtonClass } from "@/components/admin/ui/button";
import { CalendarIcon, ClientsIcon, NoteIcon } from "@/components/admin/ui/icons";

/**
 * The rail's shortcuts on a lead: jump to the note composer, to the
 * follow-up date, or to the client section (create the client once the
 * lead is Won, or open the one it became). Each is a link to a part of the
 * same page, so it works without JavaScript too; with it, the field is
 * focused and a folded rail section unfolds (see `RailSection`).
 */
export function LeadQuickActions({
  noteFieldId,
  followUpFieldId,
  clientId,
  won,
}: {
  noteFieldId: string;
  followUpFieldId: string;
  clientId: string | null;
  won: boolean;
}) {
  const focusSoon = (fieldId: string) => () => {
    window.setTimeout(() => document.getElementById(fieldId)?.focus({ preventScroll: false }), 50);
  };
  const action = adminButtonClass({ variant: "secondary", className: "w-full justify-start" });

  return (
    <div className="flex flex-col gap-2">
      <a href="#activity" onClick={focusSoon(noteFieldId)} className={action}>
        <NoteIcon className="size-4" />
        Add note
      </a>
      <a href="#follow-up" onClick={focusSoon(followUpFieldId)} className={action}>
        <CalendarIcon className="size-4" />
        Set follow-up
      </a>
      {clientId ? (
        <Link href={`/admin/clients/${clientId}`} className={action}>
          <ClientsIcon className="size-4" />
          Open client
        </Link>
      ) : won ? (
        <a href="#client" className={adminButtonClass({ className: "w-full justify-start" })}>
          <ClientsIcon className="size-4" />
          Convert to client
        </a>
      ) : (
        <p className="text-xs text-ink-muted">Convert to client opens once the lead is Won.</p>
      )}
    </div>
  );
}
