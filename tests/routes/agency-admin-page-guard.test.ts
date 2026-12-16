import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig, { ADMIN_SECURITY_HEADERS } from "../../next.config";

/**
 * Static guarantees for the `/admin` sign-in. A layout check is not enough
 * in the App Router (it doesn't re-run on client navigation, and it doesn't
 * stop a child page from rendering), so every page checks for itself, and
 * every route handler and Server Action file authorizes too.
 */
const projectRoot = path.resolve(__dirname, "../..");
const panelDir = path.join(projectRoot, "src/app/admin/(panel)");

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
  );
}

const panelFiles = listFiles(panelDir);
const relative = (file: string) => path.relative(projectRoot, file).replaceAll("\\", "/");

describe("/admin route protection", () => {
  const pages = panelFiles.filter((file) => file.endsWith("page.tsx"));

  it("has the panel pages and the account page inside the (panel) group", () => {
    expect(pages.length).toBeGreaterThanOrEqual(20);
    expect(existsSync(path.join(panelDir, "account/page.tsx"))).toBe(true);
  });

  it.each(pages.map(relative))("%s calls requireAdminPage() before anything else", (file) => {
    const source = readFileSync(path.join(projectRoot, file), "utf8");
    const body = source.slice(source.indexOf("export default async function"));
    const firstStatement = body.slice(body.indexOf("{", body.indexOf(")")) + 1).trimStart();
    expect(firstStatement).toMatch(/^(const \w+ = )?await requireAdminPage\(\);/);
  });

  it.each(panelFiles.filter((file) => file.endsWith("route.ts")).map(relative))(
    "%s authorizes the request itself",
    (file) => {
      const source = readFileSync(path.join(projectRoot, file), "utf8");
      expect(source).toMatch(/requireAgencyAdmin\(\)|authorizeAgencyAdminAction\(\)/);
    },
  );

  it.each(panelFiles.filter((file) => file.endsWith("actions.ts")).map(relative))(
    "%s authorizes every exported action",
    (file) => {
      const source = readFileSync(path.join(projectRoot, file), "utf8");
      const AUTH_CALL = /authorizeAgencyAdminAction\(|requireAgencyAdmin\(|getCurrentAdminSession\(/;
      // Split into top-level function bodies, so an action may authorize through a helper in the same file.
      const functions = [...source.matchAll(/^(?:export )?(?:async )?function (\w+)/gm)].map((match, index, all) => ({
        name: match[1],
        exported: match[0].startsWith("export async"),
        body: source.slice(match.index, all[index + 1]?.index),
      }));
      const authorizingHelpers = functions
        .filter((fn) => !fn.exported && AUTH_CALL.test(fn.body))
        .map((fn) => new RegExp(`\\b${fn.name}\\(`));
      const actions = functions.filter((fn) => fn.exported);
      expect(actions.length).toBeGreaterThan(0);
      for (const action of actions) {
        const authorizes = AUTH_CALL.test(action.body) || authorizingHelpers.some((helper) => helper.test(action.body));
        expect(authorizes, action.name).toBe(true);
      }
    },
  );

  it("keeps the sign-in page outside the panel, with no browser sign-in route and no /api/admin", () => {
    expect(existsSync(path.join(projectRoot, "src/app/admin/login/page.tsx"))).toBe(true);
    expect(existsSync(path.join(projectRoot, "src/app/admin/browser-sign-in"))).toBe(false);
    expect(existsSync(path.join(projectRoot, "src/app/api/admin"))).toBe(false);
    const topLevel = readdirSync(path.join(projectRoot, "src/app/admin"));
    expect(topLevel.sort()).toEqual(["(panel)", "login"]);
  });

  it("never reads the retired Basic Auth settings anywhere in the agency admin", () => {
    const sources = [
      ...listFiles(path.join(projectRoot, "src/app/admin")),
      ...listFiles(path.join(projectRoot, "src/lib/agency-admin")),
      ...listFiles(path.join(projectRoot, "src/components/admin")),
      path.join(projectRoot, "src/proxy.ts"),
    ];
    for (const file of sources) {
      const source = readFileSync(file, "utf8");
      expect(source, relative(file)).not.toMatch(/process\.env\.(AGENCY_ADMIN_\w+|ADMIN_AUTH_MODE)/);
    }
  });
});

describe("/admin security headers", () => {
  it("sends frame, referrer, sniffing and robots headers on /admin and everything under it", async () => {
    const rules = await nextConfig.headers!();
    expect(rules.map((rule) => rule.source)).toEqual(["/admin", "/admin/:path*"]);
    for (const rule of rules) expect(rule.headers).toEqual(ADMIN_SECURITY_HEADERS);

    const byKey = Object.fromEntries(ADMIN_SECURITY_HEADERS.map(({ key, value }) => [key, value]));
    expect(byKey).toEqual({
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": "frame-ancestors 'none'",
      // Not no-referrer: that makes browsers send Origin: null on POSTs and breaks every action's origin check.
      "Referrer-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    });
  });
});
