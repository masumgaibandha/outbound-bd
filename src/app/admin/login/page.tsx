import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AdminLoginForm } from "@/components/admin/auth/login-form";
import { Logo } from "@/components/public/logo";
import { getAgencyAdminIdentity } from "@/lib/agency-admin/admin-auth";
import { getAdminLoginEnv } from "@/lib/agency-admin/env";
import { safeAdminNext } from "@/lib/agency-admin/safe-next";

/**
 * `/admin/login`, outside the `(panel)` group so it has no admin shell.
 *
 * - Already signed in: straight on to `next`.
 * - Otherwise the form; the only way into `/admin` (Phase 1c removed the
 *   old Basic Auth and its "Use browser sign-in" link).
 */
export const metadata: Metadata = {
  title: { absolute: "Sign in | Outbound BD Admin" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function LoginShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-5 py-12 font-sans">
      <div className="w-full max-w-sm">
        <div className="rounded-2xl border border-hairline bg-surface px-7 py-9 shadow-sm sm:px-9">
          <Logo surface="canvas" className="mx-auto h-8 w-auto" priority />
          {children}
        </div>
      </div>
    </main>
  );
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : null;
  const next = safeAdminNext(rawNext);

  if (await getAgencyAdminIdentity()) redirect(next);

  const configured = getAdminLoginEnv() !== null;

  return (
    <LoginShell>
      <h1 className="mt-8 text-center font-heading text-3xl text-ink">Welcome back</h1>
      <p className="mt-2 text-center text-sm text-ink-muted">Sign in to the Outbound BD admin.</p>
      {params.signedOut === "1" ? (
        <p role="status" className="mt-6 rounded-lg bg-canvas-alt px-3.5 py-2.5 text-center text-sm text-ink-muted">
          You&apos;re signed out.
        </p>
      ) : null}
      {configured ? (
        <AdminLoginForm next={next} />
      ) : (
        <p role="alert" className="mt-8 rounded-lg border border-error/25 bg-error/5 px-3.5 py-2.5 text-sm text-error">
          Sign-in is not available right now.
        </p>
      )}
    </LoginShell>
  );
}
