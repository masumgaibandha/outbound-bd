import type { Metadata } from "next";
import Link from "next/link";

import { LeadBulkBar } from "@/components/admin/leads/lead-bulk-bar";
import { LeadsViewTabs } from "@/components/admin/leads/leads-view-tabs";
import { LEAD_COLUMNS } from "@/components/admin/leads/lead-table";
import { adminButtonClass } from "@/components/admin/ui/button";
import { DataTable } from "@/components/admin/ui/data-table";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { Field, inputClass, selectClass } from "@/components/admin/ui/form";
import { DownloadIcon, ImportIcon, LeadsIcon, PlusIcon } from "@/components/admin/ui/icons";
import { ListToolbar, type ActiveFilter } from "@/components/admin/ui/list-toolbar";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { ViewTabs } from "@/components/admin/ui/view-tabs";
import {
  CHANNEL_LABELS,
  CHANNEL_VALUES,
  LEAD_TAG_VALUES,
  SOURCE_LABELS,
  SOURCE_VALUES,
  STATUS_LABELS,
  STATUS_VALUES,
  tagLabel,
} from "@/lib/agency-admin/labels";
import { findConvertedLeadIds } from "@/lib/agency-admin/lead-delete";
import { countLeadsByView, listLeadsPage } from "@/lib/agency-admin/leads-repository";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";
import { leadsQueryString } from "@/lib/agency-admin/query";
import {
  LEADS_PAGE_SIZE,
  LEAD_VIEW_VALUES,
  parseLeadFilters,
  parseLeadsPageParam,
  type LeadFiltersInput,
  type LeadView,
  type RawSearchParams,
} from "@/lib/agency-admin/validation";

export const metadata: Metadata = {
  title: "Leads",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminLeadsPageProps {
  searchParams: Promise<RawSearchParams>;
}

const VIEW_LABELS: Record<LeadView, string> = {
  open: "Open",
  due: "Due today",
  new: "New",
  won: "Won",
  lost: "Lost",
  all: "All",
};

const FOLLOW_UP_LABELS = {
  today: "Due today or earlier",
  overdue: "Overdue",
  week: "Due within 7 days",
  none: "None planned",
} as const;

const SORT_LABELS = {
  newest: "Newest first",
  "follow-up": "Next follow-up",
  updated: "Recently updated",
} as const;

const BULK_FORM_ID = "leads-bulk";

/**
 * The view the list shows. Open by default; a stage filter replaces the
 * stage-based views (Open, New, Won, Lost) with All, so "Stage: Won" never
 * shows an empty Open list. Due today still narrows a stage filter.
 */
function effectiveView(filters: LeadFiltersInput): LeadView {
  const view = filters.view ?? (filters.status ? "all" : "open");
  return filters.status && view !== "due" ? "all" : view;
}

function href(filters: LeadFiltersInput, extra: Record<string, string> = {}): string {
  const query = leadsQueryString(filters, extra);
  return query ? `/admin/leads?${query}` : "/admin/leads";
}

function activeFilters(filters: LeadFiltersInput): ActiveFilter[] {
  const chips: ActiveFilter[] = [];
  const without = (key: keyof LeadFiltersInput) => href({ ...filters, [key]: undefined });
  if (filters.q) chips.push({ label: `Search: ${filters.q}`, removeHref: without("q") });
  if (filters.status) chips.push({ label: `Stage: ${STATUS_LABELS[filters.status as keyof typeof STATUS_LABELS]}`, removeHref: without("status") });
  if (filters.channel) chips.push({ label: `Channel: ${CHANNEL_LABELS[filters.channel as keyof typeof CHANNEL_LABELS]}`, removeHref: without("channel") });
  if (filters.source) chips.push({ label: `Source: ${SOURCE_LABELS[filters.source as keyof typeof SOURCE_LABELS]}`, removeHref: without("source") });
  if (filters.tag) chips.push({ label: `Tag: ${tagLabel(filters.tag)}`, removeHref: without("tag") });
  if (filters.followUp) chips.push({ label: `Follow-up: ${FOLLOW_UP_LABELS[filters.followUp]}`, removeHref: without("followUp") });
  if (filters.from) chips.push({ label: `Added from ${filters.from}`, removeHref: without("from") });
  if (filters.to) chips.push({ label: `Added to ${filters.to}`, removeHref: without("to") });
  if (filters.sort && filters.sort !== "newest") chips.push({ label: `Sort: ${SORT_LABELS[filters.sort]}`, removeHref: without("sort") });
  return chips;
}

export default async function AdminLeadsPage({ searchParams }: AdminLeadsPageProps) {
  await requireAdminPage();
  const resolvedSearchParams = await searchParams;
  const filters = parseLeadFilters(resolvedSearchParams);
  const page = parseLeadsPageParam(resolvedSearchParams.page);
  const view = effectiveView(filters);

  const [{ leads, totalCount }, viewCounts] = await Promise.all([
    listLeadsPage({ ...filters, view }, page, LEADS_PAGE_SIZE),
    countLeadsByView({ ...filters, status: undefined }),
  ]);
  const convertedIds = await findConvertedLeadIds(leads.map((lead) => lead.id));
  const totalPages = Math.max(1, Math.ceil(totalCount / LEADS_PAGE_SIZE));
  const chips = activeFilters(filters);
  const hasFilters = chips.length > 0 || viewCounts.all > 0;

  const csvHref = `/admin/leads/export?${leadsQueryString({ ...filters, view: view === "all" ? undefined : view })}`;

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Leads"
        description="Every lead from the website forms and your own outreach. Times are Asia/Dhaka."
        views={<LeadsViewTabs active="table" />}
        secondaryActions={
          <>
            <Link href="/admin/leads/import" className={adminButtonClass({ variant: "secondary" })}>
              <ImportIcon className="size-4" />
              Import
            </Link>
            <a href={csvHref} className={adminButtonClass({ variant: "secondary" })}>
              <DownloadIcon className="size-4" />
              Download CSV
            </a>
          </>
        }
        actions={
          <Link href="/admin/leads/new" className={adminButtonClass()}>
            <PlusIcon className="size-4" />
            Add lead
          </Link>
        }
      />

      {resolvedSearchParams.deleted === "1" ? (
        <p role="status" className="mb-4 rounded-lg border border-success/25 bg-success/5 px-4 py-3 text-sm text-success">
          Lead deleted.
        </p>
      ) : null}

      <ViewTabs
        label="Saved views"
        className="mb-4"
        tabs={LEAD_VIEW_VALUES.map((key) => ({
          href: href({ ...filters, status: undefined, view: key === "open" ? undefined : key }),
          label: VIEW_LABELS[key],
          count: viewCounts[key],
          active: key === view,
        }))}
      />

      <ListToolbar
        action="/admin/leads"
        search={{ label: "Search leads", placeholder: "Name, email, company or domain", defaultValue: filters.q }}
        hidden={{ view: filters.view }}
        active={chips}
        clearHref={filters.view ? `/admin/leads?view=${filters.view}` : "/admin/leads"}
      >
        <Field label="Stage" htmlFor="leads-status">
          <select id="leads-status" name="status" defaultValue={filters.status ?? ""} className={selectClass}>
            <option value="">Any</option>
            {STATUS_VALUES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Channel" htmlFor="leads-channel">
          <select id="leads-channel" name="channel" defaultValue={filters.channel ?? ""} className={selectClass}>
            <option value="">Any</option>
            {CHANNEL_VALUES.map((channel) => (
              <option key={channel} value={channel}>
                {CHANNEL_LABELS[channel]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Source" htmlFor="leads-source">
          <select id="leads-source" name="source" defaultValue={filters.source ?? ""} className={selectClass}>
            <option value="">All</option>
            {SOURCE_VALUES.map((source) => (
              <option key={source} value={source}>
                {SOURCE_LABELS[source]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tag" htmlFor="leads-tag">
          <select id="leads-tag" name="tag" defaultValue={filters.tag ?? ""} className={selectClass}>
            <option value="">Any</option>
            {LEAD_TAG_VALUES.map((tag) => (
              <option key={tag} value={tag}>
                {tagLabel(tag)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Follow-up" htmlFor="leads-follow-up">
          <select id="leads-follow-up" name="followUp" defaultValue={filters.followUp ?? ""} className={selectClass}>
            <option value="">Any</option>
            {Object.entries(FOLLOW_UP_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Added from" htmlFor="leads-from">
            <input id="leads-from" type="date" name="from" defaultValue={filters.from ?? ""} className={inputClass} />
          </Field>
          <Field label="Added to" htmlFor="leads-to">
            <input id="leads-to" type="date" name="to" defaultValue={filters.to ?? ""} className={inputClass} />
          </Field>
        </div>
        <Field label="Sort" htmlFor="leads-sort">
          <select id="leads-sort" name="sort" defaultValue={filters.sort ?? "newest"} className={selectClass}>
            {Object.entries(SORT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </ListToolbar>

      <Card className="mt-4 overflow-hidden" as="div">
        <LeadBulkBar formId={BULK_FORM_ID} totalCount={totalCount} convertedIds={convertedIds} />
        <DataTable
          columns={LEAD_COLUMNS}
          rows={leads}
          rowKey={(lead) => lead.id}
          rowHref={(lead) => `/admin/leads/${lead.id}`}
          selection={{ formId: BULK_FORM_ID, label: (lead) => lead.name }}
          caption={`Leads: ${VIEW_LABELS[view]}`}
          minWidthClass="md:min-w-[960px]"
          empty={
            hasFilters ? (
              <EmptyState
                icon={<LeadsIcon className="size-6" />}
                title="No leads match these filters."
                description="Try another view, a wider date range, or clear the filters."
                action={
                  <Link href="/admin/leads?view=all" className={adminButtonClass({ variant: "secondary", size: "sm" })}>
                    Show all leads
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={<LeadsIcon className="size-6" />}
                title="No leads yet."
                description="Website form submissions appear here automatically. You can also add a lead by hand or import a CSV."
                action={
                  <Link href="/admin/leads/new" className={adminButtonClass({ size: "sm" })}>
                    Add lead
                  </Link>
                }
              />
            )
          }
        />
        <Pagination page={page} totalPages={totalPages} hrefForPage={(target) => href(filters, { page: String(target) })} />
      </Card>
    </AdminPage>
  );
}
