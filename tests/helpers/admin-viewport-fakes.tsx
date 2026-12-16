import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Stand-ins for `tests/visual/admin-viewport.test.tsx`, which renders the
 * admin outside Next: request headers of a signed-in admin, and the logo
 * as a plain `<img>` of the real PNG (inlined, with its real size), since
 * `next/image` needs Next's image loader for static imports.
 */
const LOGOS = {
  lockup: { file: "outbound-bd-lockup-transparent.png", width: 1106, height: 217 },
  mark: { file: "outbound-bd-mark-transparent.png", width: 1024, height: 1024 },
};

function dataUri(file: string): string {
  const bytes = readFileSync(path.resolve(__dirname, "../../src/assets/logos", file));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

export function fakeNextHeaders() {
  const values = new Map([
    ["x-forwarded-host", "admin.example.test"],
    ["x-forwarded-proto", "https"],
    ["user-agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"],
  ]);
  return {
    headers: async () => ({ get: (key: string) => values.get(key.toLowerCase()) ?? null }),
    cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false, set: () => {}, delete: () => {} }),
  };
}

export function fakeLogoModule() {
  return {
    Logo: ({ className, variant = "lockup" }: { className?: string; variant?: "lockup" | "mark" }) => {
      const { file, width, height } = LOGOS[variant];
      // eslint-disable-next-line @next/next/no-img-element -- test-only stand-in for next/image, never shipped.
      return <img alt="Outbound BD" src={dataUri(file)} className={className} width={width} height={height} />;
    },
  };
}
