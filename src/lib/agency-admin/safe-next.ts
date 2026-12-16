/**
 * Where to send the admin after signing in. Only a path inside `/admin`
 * is accepted (never another site, never `//host`, never the sign-in pages
 * themselves); anything else becomes `/admin`. Client-safe.
 */

export const ADMIN_HOME = "/admin";
export const ADMIN_LOGIN_PATH = "/admin/login";
export const ADMIN_BROWSER_SIGN_IN_PATH = "/admin/browser-sign-in";
/** Set by `src/proxy.ts` on every `/admin` request it lets through, so a page can build its `?next=`. */
export const ADMIN_PATH_HEADER = "x-obd-admin-path";

const PLACEHOLDER_ORIGIN = "https://admin.invalid";

export function safeAdminNext(raw: string | null | undefined): string {
  if (!raw || raw.length > 1024) return ADMIN_HOME;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return ADMIN_HOME;

  let url: URL;
  try {
    url = new URL(raw, PLACEHOLDER_ORIGIN);
  } catch {
    return ADMIN_HOME;
  }
  if (url.origin !== PLACEHOLDER_ORIGIN) return ADMIN_HOME;

  const { pathname } = url;
  if (pathname !== ADMIN_HOME && !pathname.startsWith(`${ADMIN_HOME}/`)) return ADMIN_HOME;
  if (pathname.startsWith(ADMIN_LOGIN_PATH) || pathname.startsWith(ADMIN_BROWSER_SIGN_IN_PATH)) return ADMIN_HOME;

  url.searchParams.delete("_rsc");
  return `${pathname}${url.search}`;
}

/** `/admin/login`, with `?next=` only when it isn't the dashboard. */
export function adminLoginUrl(next: string | null | undefined): string {
  const target = safeAdminNext(next);
  return target === ADMIN_HOME ? ADMIN_LOGIN_PATH : `${ADMIN_LOGIN_PATH}?next=${encodeURIComponent(target)}`;
}
