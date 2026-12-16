"use client";

import { useEffect } from "react";

import { cx } from "@/components/admin/ui/cx";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/agency-admin/messages";

/**
 * When a session ends mid-task, an admin Server Action answers with
 * `SESSION_EXPIRED_MESSAGE` instead of doing anything. Whatever shows that
 * message (`FormMessage`, the board, the blog editor) renders
 * `SessionExpiredNotice`, which opens `SessionExpiredDialog` (mounted once
 * by the admin layout, see `session-expired.tsx`). Kept apart from the
 * dialog so `ui/form.tsx` can use it without a circular import.
 */

export const SESSION_EXPIRED_EVENT = "obd-admin:session-expired";

export function openSignInDialog(): void {
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

export function isSessionExpiredMessage(message: string | null | undefined): boolean {
  return message === SESSION_EXPIRED_MESSAGE;
}

/** The message plus a "Sign in again" button; opens the dialog by itself when it first appears. */
export function SessionExpiredNotice({ className }: { className?: string }) {
  useEffect(() => {
    openSignInDialog();
  }, []);

  return (
    <p role="status" className={cx("text-sm font-medium text-error", className)}>
      {SESSION_EXPIRED_MESSAGE}{" "}
      <button
        type="button"
        onClick={openSignInDialog}
        className="font-semibold text-action underline-offset-4 hover:underline"
      >
        Sign in again
      </button>
    </p>
  );
}
