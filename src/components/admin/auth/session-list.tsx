"use client";

import { useActionState } from "react";

import {
  signOutEverywhereAction,
  signOutSessionAction,
  type AccountActionState,
} from "@/app/admin/(panel)/account/actions";
import { Badge } from "@/components/admin/ui/badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FormMessage } from "@/components/admin/ui/form";

export interface SessionRow {
  id: string;
  device: string;
  country?: string;
  signedIn: string;
  lastActive: string;
  ends: string;
  persistent: boolean;
  current: boolean;
}

const INITIAL: AccountActionState = { ok: false, message: "" };

function SessionItem({ session }: { session: SessionRow }) {
  const [state, action, pending] = useActionState(signOutSessionAction, INITIAL);

  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between" data-testid="admin-session">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
          {session.device}
          {session.current ? <Badge tone="action">This browser</Badge> : null}
          <Badge tone="muted">{session.persistent ? "Kept signed in" : "Ends when the browser closes"}</Badge>
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          {session.country ? `${session.country}. ` : ""}Signed in {session.signedIn}. Last active {session.lastActive}.
          Ends by {session.ends}.
        </p>
        <FormMessage ok={state.ok} message={state.message} className="mt-1 text-xs" />
      </div>
      <form action={action}>
        <input type="hidden" name="sessionId" value={session.id} />
        <button type="submit" disabled={pending} className={adminButtonClass({ variant: "secondary", size: "sm" })}>
          {pending ? "Signing out..." : "Sign out"}
        </button>
      </form>
    </li>
  );
}

export function SessionList({ sessions }: { sessions: SessionRow[] }) {
  const [state, action, pending] = useActionState(signOutEverywhereAction, INITIAL);

  return (
    <div>
      <ul className="divide-y divide-hairline">
        {sessions.map((session) => (
          <SessionItem key={session.id} session={session} />
        ))}
      </ul>
      <form
        action={action}
        className="flex flex-col gap-2 border-t border-hairline px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-xs text-ink-muted">Signs out every browser, this one included.</p>
        <button type="submit" disabled={pending} className={adminButtonClass({ variant: "danger", size: "sm" })}>
          {pending ? "Signing out..." : "Sign out everywhere"}
        </button>
      </form>
      <FormMessage ok={state.ok} message={state.message} className="px-5 pb-4" />
    </div>
  );
}
