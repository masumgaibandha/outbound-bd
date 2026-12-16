import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

import { metadata as layoutMetadata } from "@/app/admin/(panel)/layout";
import { metadata as loginMetadata } from "@/app/admin/login/page";

/**
 * Every admin tab reads "<Page> | Outbound BD Admin": the panel layout owns
 * the suffix, so a page sets only its own name.
 */
const projectRoot = path.resolve(__dirname, "../..");
const panelDir = path.join(projectRoot, "src/app/admin/(panel)");

function listPages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listPages(path.join(dir, entry.name)) : entry.name === "page.tsx" ? [path.join(dir, entry.name)] : [],
  );
}

describe("/admin page titles", () => {
  it("suffixes every panel page with | Outbound BD Admin", () => {
    expect(layoutMetadata.title).toEqual({ template: "%s | Outbound BD Admin", default: "Outbound BD Admin" });
    expect(loginMetadata.title).toEqual({ absolute: "Sign in | Outbound BD Admin" });
  });

  it.each(listPages(panelDir).map((file) => path.relative(projectRoot, file).replaceAll("\\", "/")))(
    "%s sets a plain title with no suffix of its own",
    (file) => {
      const source = readFileSync(path.join(projectRoot, file), "utf8");
      const match = source.match(/export const metadata: Metadata = \{[^]*?title: ("[^"]+")/);
      expect(match, "has a metadata title").not.toBeNull();
      const title = JSON.parse(match![1]) as string;
      expect(title).not.toMatch(/\||Agency Admin|Outbound BD/);
    },
  );
});
