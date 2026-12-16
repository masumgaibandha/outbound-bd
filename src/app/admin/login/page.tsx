import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AdminLoginForm } from "@/components/admin/auth/login-form";
import { Logo } from "@/components/public/logo";
import { getAgencyAdminIdentity } from "@/lib/agency-admin/admin-auth";
import { getAdminAuthMode, getAdminLoginEnv } from "@/lib/agency-admin/env";
import { ADMIN_BROWSER_SIGN_IN_PATH, safeAdminNext } from "@/lib/agency-admin/safe-next";

/**
 * `/admin/login`, outside the `(panel)` group so it has no admin shell.
 *
 * - Already signed in: straight on to `next`.
 * - Basic mode (`ADMIN_AUTH_MODE` unset): the proxy's Basic Auth challenge
 *   runs before this page, as for every `/admin` path; the form is never
 *   shown, only the old "Not authorized" notice.
 * - Both mode: the form plus a small "Use browser sign-in" link.
 */
export const metadata: Metadata = {
  title: "Sign in | Agency Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function LoginShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-5 py-12 font-sans">
      <div className="w-full max-w-sm">
        <div className="rounded-2xl border border-hairline bg-surface px-7 py-9 shadow-sm sm:px-9">
          <Logo surface="canvas" className="mx-auto h-8 w-auto" priority />
          {children}
        </div>
        {footer}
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

  const mode = getAdminAuthMode();
  if (mode === "basic") {
    return (
      <LoginShell>
        <h1 className="mt-8 text-center font-heading text-2xl text-ink">Not authorized</h1>
        <p className="mt-2 text-center text-sm text-ink-muted">
          Sign in with valid admin credentials to view this page.
        </p>
      </LoginShell>
    );
  }

  const configured = getAdminLoginEnv() !== null;
  const browserSignInHref =
    next === "/admin" ? ADMIN_BROWSER_SIGN_IN_PATH : `${ADMIN_BROWSER_SIGN_IN_PATH}?next=${encodeURIComponent(next)}`;

  return (
    <LoginShell
      footer={
        mode === "both" ? (
          <p className="mt-6 text-center text-xs text-ink-muted">
            {/* A plain link, not next/link: it needs a full page load for the browser's own sign-in prompt. */}
            <a href={browserSignInHref} className="underline-offset-4 hover:text-ink hover:underline">
              Use browser sign-in
            </a>
          </p>
        ) : null
      }
    >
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
