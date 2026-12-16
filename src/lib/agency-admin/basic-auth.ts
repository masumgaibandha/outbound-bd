import { timingSafeStringEqual } from "@/lib/masterclass/timing-safe-equal";

/**
 * The agency admin's HTTP Basic Auth check, shared by `src/proxy.ts`,
 * `requireAgencyAdmin()` and `/admin/browser-sign-in`. Pure: the caller
 * passes the `Authorization` header and the configured credentials.
 */

export function decodeBasicAuth(authHeader: string | null | undefined): { user: string; password: string } | null {
  if (!authHeader || !authHeader.startsWith("Basic ")) return null;

  let decoded: string;
  try {
    decoded = Buffer.from(authHeader.slice("Basic ".length), "base64").toString("utf-8");
  } catch {
    return null;
  }

  const separatorIndex = decoded.indexOf(":");
  if (separatorIndex === -1) return null;
  return { user: decoded.slice(0, separatorIndex), password: decoded.slice(separatorIndex + 1) };
}

/** The verified username, or `null`. Both fields are compared in constant time. */
export function verifyBasicAuth(
  authHeader: string | null | undefined,
  expected: { username: string; password: string } | null,
): string | null {
  if (!expected) return null;
  const credentials = decodeBasicAuth(authHeader);
  if (!credentials) return null;
  const userMatches = timingSafeStringEqual(credentials.user, expected.username);
  const passwordMatches = timingSafeStringEqual(credentials.password, expected.password);
  return userMatches && passwordMatches ? credentials.user : null;
}
