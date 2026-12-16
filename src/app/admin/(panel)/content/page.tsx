import type { Metadata } from "next";
import Link from "next/link";

import { Badge, type BadgeTone } from "@/components/admin/ui/badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { formatContentUpdatedAt, getSiteContentAdminView, type SiteContentAdminStatus } from "@/lib/site-content/admin";
import { SITE_CONTENT_KEYS, SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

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

const STATUS_TONE: Record<SiteContentAdminStatus, BadgeTone> = {
  default: "muted",
  edited: "success",
  invalid: "error",
};

/** Every editable content block, with whether the site shows saved values or the built-in default. */
export default async function AdminContentPage() {
  await requireAdminPage();
  const views = await Promise.all(SITE_CONTENT_KEYS.map((key) => getSiteContentAdminView(key)));

  return (
    <AdminPage>
      <PageHeader
        title="Site content"
        description="Edit figures and copy shown on the public site. A block marked Default shows the values built into the code; saving it here overrides them until you reset it."
      />
      <p className="-mt-3 mb-6 max-w-2xl text-sm leading-relaxed text-ink-muted lg:-mt-5 lg:mb-8">
        Which testimonials, plans and one-time services exist is fixed in code: each has a fixed id and is only added
        or removed in code. Their wording and prices are edited here.
      </p>

      <Card>
        <ul className="divide-y divide-hairline">
          {views.map((view) => {
            const entry = SITE_CONTENT_REGISTRY[view.key];
            return (
              <li key={view.key} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/content/${view.key}`}
                      className="font-semibold text-ink transition-colors hover:text-action"
                    >
                      {entry.title}
                    </Link>
                    <Badge tone={STATUS_TONE[view.status]}>{STATUS_LABEL[view.status]}</Badge>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">{entry.description}</p>
                  {view.updatedAt ? (
                    <p className="mt-1 text-xs text-ink-muted/80">Last saved {formatContentUpdatedAt(view.updatedAt)}</p>
                  ) : null}
                </div>
                <Link href={`/admin/content/${view.key}`} className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                  Edit
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </AdminPage>
  );
}
