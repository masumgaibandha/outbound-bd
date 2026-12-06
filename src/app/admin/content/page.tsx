import type { Metadata } from "next";
import Link from "next/link";

import { formatContentUpdatedAt, getSiteContentAdminView, type SiteContentAdminStatus } from "@/lib/site-content/admin";
import { SITE_CONTENT_KEYS, SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";

export const metadata: Metadata = {
  title: "Site content",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<SiteContentAdminStatus, string> = {
  default: "Default",
  edited: "Edited",
  invalid: "Saved values invalid",
};

const STATUS_CLASS: Record<SiteContentAdminStatus, string> = {
  default: "bg-gray-100 text-gray-700",
  edited: "bg-green-100 text-green-800",
  invalid: "bg-red-100 text-red-800",
};

/** Every editable content block, with whether the site shows saved values or the built-in default. */
export default async function AdminContentPage() {
  const views = await Promise.all(SITE_CONTENT_KEYS.map((key) => getSiteContentAdminView(key)));

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-xl font-semibold">Site content</h1>
      <p className="mt-1 max-w-2xl text-sm text-gray-600">
        Edit figures and copy shown on the public site. A block marked Default shows the values built into the
        code; saving it here overrides them until you reset it.
      </p>
      <p className="mt-1 max-w-2xl text-sm text-gray-600">
        Which testimonials, plans and one-time services exist is fixed in code: each has a fixed id and is only added
        or removed in code. Their wording and prices are edited here.
      </p>

      <ul className="mt-6 divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
        {views.map((view) => {
          const entry = SITE_CONTENT_REGISTRY[view.key];
          return (
            <li key={view.key} className="flex flex-wrap items-start justify-between gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/content/${view.key}`} className="font-medium text-gray-900 hover:text-blue-600">
                    {entry.title}
                  </Link>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[view.status]}`}>
                    {STATUS_LABEL[view.status]}
                  </span>
                </div>
                <p className="mt-1 text-sm text-gray-600">{entry.description}</p>
                {view.updatedAt ? (
                  <p className="mt-1 text-xs text-gray-500">Last saved {formatContentUpdatedAt(view.updatedAt)}</p>
                ) : null}
              </div>
              <Link
                href={`/admin/content/${view.key}`}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Edit
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
