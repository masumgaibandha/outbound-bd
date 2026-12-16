/**
 * Shared with `src/app/admin/(panel)/leads/actions.ts` and its tests. Kept in a
 * plain module rather than exported directly from `actions.ts` because a
 * `"use server"` file may only export async functions — Next's build fails
 * the whole module (every action in it, not just the extra export) if it
 * also exports a plain constant.
 */
export const NOT_AUTHORIZED_MESSAGE = "Not authorized.";
export const ORIGIN_REJECTED_MESSAGE = "Request rejected: origin could not be verified.";
/** Returned instead of NOT_AUTHORIZED_MESSAGE once the sign-in page is on; the UI opens the sign-in dialog for it. */
export const SESSION_EXPIRED_MESSAGE = "Your session has ended. Sign in again to continue.";
