import type { Metadata } from "next";
import Link from "next/link";

import { FounderStatsEditor } from "@/components/admin/content/founder-stats-editor";
import { formatContentUpdatedAt, getSiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";

export const metadata: Metadata = {
  title: "Founder stats",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function FounderStatsContentPage() {
  const view = await getSiteContentAdminView("founder-stats");
  const entry = SITE_CONTENT_REGISTRY["founder-stats"];

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <Link href="/admin/content" className="text-sm text-gray-600 hover:text-blue-600">
        &larr; All content
      </Link>
      <h1 className="mt-2 text-xl font-semibold">{entry.title}</h1>
      <p className="mt-1 max-w-2xl text-sm text-gray-600">{entry.description}</p>
      <p className="mt-1 text-xs text-gray-500">
        {view.updatedAt ? `Last saved ${formatContentUpdatedAt(view.updatedAt)}.` : "Never saved: the site shows the built-in defaults."}
      </p>

      {view.status === "invalid" ? (
        <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          The saved values no longer pass validation, so the site is showing the built-in defaults. Save new values
          or reset to clear them.
        </p>
      ) : null}

      <FounderStatsEditor
        initialValues={view.values}
        defaults={view.defaults}
        initialVersion={view.version}
        initiallyEdited={view.status !== "default"}
        paths={entry.paths}
      />
    </main>
  );
}
