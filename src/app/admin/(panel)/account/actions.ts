"use server";

import { isValidObjectId } from "mongoose";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import { getAdminAuthMode } from "@/lib/agency-admin/env";
import { expectedOriginFromRequestHeaders } from "@/lib/agency-admin/origin";
import {
  clearAdminSessionCookie,
  deleteAdminSession,
  deleteAllAdminSessions,
  getCurrentAdminSession,
} from "@/lib/agency-admin/session";
import { isRequestSameOrigin } from "@/lib/masterclass/origin-validation";

const SIGNED_OUT_URL = "/admin/login?signedOut=1";

export interface AccountActionState {
  ok: boolean;
  message: string;
}

/**
 * "Sign out" in the sidebar: a POST, never a link, so a prefetch or another
 * site can't sign you out. Ends this browser's session record and clears
 * the cookie. Works even when the session has already ended.
 */
export async function signOutAction(): Promise<void> {
  if (getAdminAuthMode() === "basic") redirect("/admin");

  const headerList = await headers();
  const expectedOrigin = expectedOriginFromRequestHeaders(headerList);
  if (!expectedOrigin || !isRequestSameOrigin(headerList, [expectedOrigin])) redirect("/admin");

  const current = await getCurrentAdminSession();
  if (current) await deleteAdminSession(current.id);
  await clearAdminSessionCookie();
  redirect(SIGNED_OUT_URL);
}

/** "Sign out" on one row of the Account page's session list. Signing out this browser goes to the sign-in page. */
export async function signOutSessionAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return { ok: false, message: authorized.message };

  const sessionId = String(formData.get("sessionId") ?? "");
  if (!isValidObjectId(sessionId)) return { ok: false, message: "That session could not be found." };

  const current = await getCurrentAdminSession();
  const deleted = await deleteAdminSession(sessionId);
  if (current?.id === sessionId) {
    await clearAdminSessionCookie();
    redirect(SIGNED_OUT_URL);
  }

  revalidatePath("/admin/account");
  return { ok: true, message: deleted ? "Signed out that session." : "That session had already ended." };
}

/** Ends every session, this one included. */
export async function signOutEverywhereAction(): Promise<AccountActionState> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return { ok: false, message: authorized.message };

  await deleteAllAdminSessions();
  await clearAdminSessionCookie();
  redirect(SIGNED_OUT_URL);
}
