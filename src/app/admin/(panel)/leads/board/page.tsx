import type { Metadata } from "next";
import Link from "next/link";

import { LeadBoard } from "@/components/admin/leads/lead-board";
import { LeadsViewTabs } from "@/components/admin/leads/leads-view-tabs";
import { adminButtonClass } from "@/components/admin/ui/button";
import { Field, selectClass } from "@/components/admin/ui/form";
import { ImportIcon, PlusIcon } from "@/components/admin/ui/icons";
import { ListToolbar, type ActiveFilter } from "@/components/admin/ui/list-toolbar";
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
  const boardHref = (q?: string, channel?: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (channel) params.set("channel", channel);
    const query = params.toString();
    return query ? `/admin/leads/board?${query}` : "/admin/leads/board";
  };
  const active: ActiveFilter[] = [];
  if (filters.q) active.push({ label: `Search: ${filters.q}`, removeHref: boardHref(undefined, filters.channel) });
  if (filters.channel) {
    active.push({ label: `Channel: ${CHANNEL_LABELS[filters.channel as keyof typeof CHANNEL_LABELS]}`, removeHref: boardHref(filters.q) });
  }

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Pipeline"
        description="Drag a lead by its grip, or use its Move to menu, to change its stage. Won and Lost show the last 30 days; older ones are in the table."
        actions={
          <>
            <LeadsViewTabs active="board" />
            <Link href="/admin/leads/import" className={adminButtonClass({ variant: "secondary" })}>
              <ImportIcon className="size-4" />
              Import
            </Link>
            <Link href="/admin/leads/new" className={adminButtonClass()}>
              <PlusIcon className="size-4" />
              Add lead
            </Link>
          </>
        }
      />

      <ListToolbar
        action="/admin/leads/board"
        search={{ label: "Search the board", placeholder: "Name, email, company or domain", defaultValue: filters.q }}
        active={active}
        clearHref="/admin/leads/board"
      >
        <Field label="Channel" htmlFor="board-channel">
          <select id="board-channel" name="channel" defaultValue={filters.channel ?? ""} className={selectClass}>
            <option value="">Any</option>
            {CHANNEL_VALUES.map((channel) => (
              <option key={channel} value={channel}>
                {CHANNEL_LABELS[channel]}
              </option>
            ))}
          </select>
        </Field>
      </ListToolbar>

      <div className="mt-5">
        <LeadBoard leads={leads} />
      </div>
    </AdminPage>
  );
}
