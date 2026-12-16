import type { NextConfig } from "next";

/**
 * Security headers for every `/admin` response (the agency admin and its
 * sign-in page). `Referrer-Policy: same-origin`, not `no-referrer`: with
 * `no-referrer` browsers send `Origin: null` on same-site POSTs, which
 * would fail every Server Action's origin check. Pages under `/admin` are
 * already `force-dynamic`, so Next sends `Cache-Control: no-store` itself.
 */
export const ADMIN_SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  serverExternalPackages: ["mongoose"],
  async headers() {
    return [
      { source: "/admin", headers: ADMIN_SECURITY_HEADERS },
      { source: "/admin/:path*", headers: ADMIN_SECURITY_HEADERS },
    ];
  },
};

export default nextConfig;
