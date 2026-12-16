"use server";

import { redirect } from "next/navigation";

import { attemptAdminSignIn } from "@/lib/agency-admin/login";
import { safeAdminNext } from "@/lib/agency-admin/safe-next";

export interface SignInFormState {
  ok: boolean;
  message: string;
}

/** The `/admin/login` form. On success, redirects to the form's `next` (checked by `safeAdminNext`). */
export async function signInAction(_previous: SignInFormState, formData: FormData): Promise<SignInFormState> {
  const result = await attemptAdminSignIn(formData);
  if (!result.ok) return { ok: false, message: result.message };
  redirect(safeAdminNext(String(formData.get("next") ?? "")));
}

/**
 * The "Sign in again" dialog shown in place when a session ends mid-task.
 * No redirect: the page and whatever was typed into it stay as they are.
 */
export async function signInAgainAction(_previous: SignInFormState, formData: FormData): Promise<SignInFormState> {
  const result = await attemptAdminSignIn(formData);
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true, message: "Signed in again. Repeat your last action to save it." };
}
