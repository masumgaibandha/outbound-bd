import type { Metadata } from "next";
import Link from "next/link";

import { ImportBatchUndo } from "@/components/admin/leads/import-batch-undo";
import { LeadImportWizard } from "@/components/admin/leads/lead-import-wizard";
import { Badge } from "@/components/admin/ui/badge";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { ImportIcon } from "@/components/admin/ui/icons";
import { AdminPage, PageHeader } from "@/components/admin/ui/page";
import { SectionHeading } from "@/components/admin/ui/section-heading";
import { formatDhakaDateTime } from "@/lib/agency-admin/format-date";
import { CHANNEL_LABELS } from "@/lib/agency-admin/labels";
import { listImportBatches } from "@/lib/agency-admin/lead-import-repository";
import type { LeadChannel } from "@/lib/models/inquiry";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Import leads",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLeadImportPage() {
  await requireAdminPage();
  const batches = await listImportBatches(10);

  return (
    <AdminPage>
      <PageHeader
        title="Import leads"
        description="Add a list of leads from a CSV export: a cold email tool, LinkedIn, a spreadsheet. Check it first; nothing is saved until you import, and each import can be undone."
        back={{ href: "/admin/leads", label: "Leads" }}
      />

      <LeadImportWizard />

      <section aria-labelledby="recent-imports" className="mt-12">
        <SectionHeading title="Recent imports" id="recent-imports" note="The last 10" />
        <p className="mt-3 text-sm text-ink-muted">
          Undo removes the leads an import added, except any you&apos;ve worked on since.
        </p>
        {batches.length === 0 ? (
          <EmptyState compact icon={<ImportIcon />} title="No imports yet." />
        ) : (
          <ul className="divide-y divide-hairline" data-testid="import-batches">
            {batches.map((batch) => (
              <li
                key={batch.id}
                className="flex flex-wrap items-start justify-between gap-3 py-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {batch.fileName}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {formatDhakaDateTime(batch.createdAt)} · {batch.actor} ·{" "}
                    {CHANNEL_LABELS[batch.channel as LeadChannel] ??
                      batch.channel}
                  </p>
                  <p className="mt-1.5 text-xs text-ink">
                    {batch.createdCount} added · {batch.filledCount} updated ·{" "}
                    {batch.skippedCount} skipped
                    {batch.createdCount > 0 && !batch.undoneAt ? (
                      <>
                        {" · "}
                        <Link
                          href="/admin/leads?source=import"
                          className="font-medium text-action hover:underline"
                        >
                          View leads
                        </Link>
                      </>
                    ) : null}
                  </p>
                </div>
                {batch.undoneAt ? (
                  <div className="text-right">
                    <Badge tone="muted">Undone</Badge>
                    <p className="mt-1 text-xs text-ink-muted">
                      {formatDhakaDateTime(batch.undoneAt)} · removed{" "}
                      {batch.undoRemovedCount ?? 0}
                      {batch.undoKeptCount
                        ? `, kept ${batch.undoKeptCount}`
                        : ""}
                    </p>
                  </div>
                ) : (
                  <ImportBatchUndo
                    batchId={batch.id}
                    createdCount={batch.createdCount}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminPage>
  );
}
