import Link from "next/link";

import { formatContentUpdatedAt, type SiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY, type SiteContentKey } from "@/lib/site-content/registry";

/** Back link, title, description, last-saved line and the invalid-data warning shared by every content editor page. */
export function ContentPageHeader<K extends SiteContentKey>({ view }: { view: SiteContentAdminView<K> }) {
  const entry = SITE_CONTENT_REGISTRY[view.key];
  return (
    <>
      <Link href="/admin/content" className="text-sm text-gray-600 hover:text-blue-600">
        &larr; All content
      </Link>
      <h1 className="mt-2 text-xl font-semibold">{entry.title}</h1>
      <p className="mt-1 max-w-2xl text-sm text-gray-600">{entry.description}</p>
      <p className="mt-1 text-xs text-gray-500">
        {view.updatedAt
          ? `Last saved ${formatContentUpdatedAt(view.updatedAt)}.`
          : "Never saved: the site shows the built-in defaults."}
      </p>

      {view.status === "invalid" ? (
        <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          The saved values no longer pass validation, so the site is showing the built-in defaults. Save new values
          or reset to clear them.
        </p>
      ) : null}
    </>
  );
}
