import { PageHeader } from "@/components/admin/ui/page";
import { formatContentUpdatedAt, type SiteContentAdminView } from "@/lib/site-content/admin";
import { SITE_CONTENT_REGISTRY, type SiteContentKey } from "@/lib/site-content/registry";

/** Back link, title, description, last-saved line and the invalid-data warning shared by every content editor page. */
export function ContentPageHeader<K extends SiteContentKey>({ view }: { view: SiteContentAdminView<K> }) {
  const entry = SITE_CONTENT_REGISTRY[view.key];
  return (
    <>
      <PageHeader
        title={entry.title}
        back={{ href: "/admin/content", label: "All content" }}
        description={entry.description}
        meta={
          <span className="text-xs">
            {view.updatedAt
              ? `Last saved ${formatContentUpdatedAt(view.updatedAt)}.`
              : "Never saved: the site shows the built-in defaults."}
          </span>
        }
      />

      {view.status === "invalid" ? (
        <p role="alert" className="mb-4 rounded-lg border border-error/25 bg-error/5 px-4 py-3 text-sm text-error">
          The saved values no longer pass validation, so the site is showing the built-in defaults. Save new values
          or reset to clear them.
        </p>
      ) : null}
    </>
  );
}
