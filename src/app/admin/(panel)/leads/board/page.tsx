import type { Metadata } from "next";
import Link from "next/link";

import { LeadBoard } from "@/components/admin/leads/lead-board";
import { LeadsViewTabs } from "@/components/admin/leads/leads-view-tabs";
import { adminButtonClass } from "@/components/admin/ui/button";
import { FilterBar } from "@/components/admin/ui/filter-bar";
import { Field, inputClass, selectClass } from "@/components/admin/ui/form";
import { PlusIcon } from "@/components/admin/ui/icons";
import { AdminPage, PageHeader } from "@/components/admin/ui/page";
import { CHANNEL_LABELS, CHANNEL_VALUES } from "@/lib/agency-admin/labels";
import { listBoardLeads } from "@/lib/agency-admin/leads-repository";
import { parseLeadFilters, type RawSearchParams } from "@/lib/agency-admin/validation";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Pipeline board",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLeadsBoardPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdminPage();
  const filters = parseLeadFilters(await searchParams);
  const leads = await listBoardLeads({ q: filters.q, channel: filters.channel });

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Pipeline"
        description="Drag a lead by its grip, or use its Move to menu, to change its stage. Won and Lost show the last 30 days; older ones are in the table."
        actions={
          <Link href="/admin/leads/new" className={adminButtonClass()}>
            <PlusIcon className="size-4" />
            Add lead
          </Link>
        }
      />

      <div className="mb-4">
        <LeadsViewTabs active="board" />
      </div>

      <FilterBar clearHref="/admin/leads/board" className="mb-5">
        <Field label="Search" htmlFor="board-q" className="sm:col-span-2 lg:w-72">
          <input
            id="board-q"
            type="search"
            name="q"
            defaultValue={filters.q ?? ""}
            placeholder="Name, email, company or website"
            className={inputClass}
          />
        </Field>
        <Field label="Channel" htmlFor="board-channel" className="lg:w-48">
          <select id="board-channel" name="channel" defaultValue={filters.channel ?? ""} className={selectClass}>
            <option value="">All</option>
            {CHANNEL_VALUES.map((channel) => (
              <option key={channel} value={channel}>
                {CHANNEL_LABELS[channel]}
              </option>
            ))}
          </select>
        </Field>
      </FilterBar>

      <LeadBoard leads={leads} />
    </AdminPage>
  );
}
