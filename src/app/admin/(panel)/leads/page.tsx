import type { Metadata } from "next";
import Link from "next/link";

import { LeadsViewTabs } from "@/components/admin/leads/leads-view-tabs";
import { FollowUpDate, StageBadge } from "@/components/admin/leads/stage-badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/admin/ui/data-table";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { FilterBar } from "@/components/admin/ui/filter-bar";
import { Field, inputClass, selectClass } from "@/components/admin/ui/form";
import {
  DownloadIcon,
  ImportIcon,
  PlusIcon,
} from "@/components/admin/ui/icons";
import { AdminPage, Card, PageHeader } from "@/components/admin/ui/page";
import { Pagination } from "@/components/admin/ui/pagination";
import { formatDhakaDateOnly } from "@/lib/agency-admin/format-date";
import {
  CHANNEL_LABELS,
  CHANNEL_VALUES,
  SOURCE_LABELS,
  SOURCE_VALUES,
  LEAD_TAG_VALUES,
  tagLabel,
  STATUS_LABELS,
  STATUS_VALUES,
  isClosedStatus,
  serviceOrNeedLabel,
} from "@/lib/agency-admin/labels";
import {
  listLeadsPage,
  type LeadListRow,
} from "@/lib/agency-admin/leads-repository";
import { leadsQueryString } from "@/lib/agency-admin/query";
import {
  LEADS_PAGE_SIZE,
  parseLeadFilters,
  parseLeadsPageParam,
  type RawSearchParams,
} from "@/lib/agency-admin/validation";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Leads",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminLeadsPageProps {
  searchParams: Promise<RawSearchParams>;
}

const FOLLOW_UP_OPTIONS = [
  { value: "today", label: "Due today or earlier" },
  { value: "overdue", label: "Overdue" },
  { value: "week", label: "Due within 7 days" },
  { value: "none", label: "None planned" },
] as const;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "follow-up", label: "Next follow-up" },
  { value: "updated", label: "Recently updated" },
] as const;

const COLUMNS: DataTableColumn<LeadListRow>[] = [
  {
    key: "name",
    header: "Lead",
    primary: true,
    cell: (lead) => (
      <div className="min-w-0">
        <Link
          href={`/admin/leads/${lead.id}`}
          className="font-semibold text-ink hover:text-action"
        >
          {lead.name}
        </Link>
        <p className="truncate text-xs text-ink-muted">
          {lead.company ?? lead.domain ?? lead.email}
        </p>
      </div>
    ),
  },
  {
    key: "stage",
    header: "Stage",
    cell: (lead) => <StageBadge status={lead.status} />,
  },
  {
    key: "followUp",
    header: "Follow-up",
    cell: (lead) => (
      <FollowUpDate
        at={lead.nextFollowUpAt}
        closed={isClosedStatus(lead.status)}
      />
    ),
  },
  {
    key: "channel",
    header: "Channel",
    cell: (lead) => (
      <span className="text-ink-muted">
        {CHANNEL_LABELS[lead.channel] ?? lead.channel}
        {lead.channel === "website-form" ? (
          <span className="block text-xs text-ink-muted/80">
            {SOURCE_LABELS[lead.source] ?? lead.source}
          </span>
        ) : null}
      </span>
    ),
  },
  {
    key: "email",
    header: "Email",
    cell: (lead) => <span className="text-ink-muted">{lead.email}</span>,
    hideOnMobile: true,
  },
  {
    key: "interest",
    header: "Interest",
    cell: (lead) => (
      <span className="text-ink-muted">
        {serviceOrNeedLabel(lead.source, lead.service, lead.need)}
      </span>
    ),
    hideOnMobile: true,
  },
  {
    key: "created",
    header: "Added",
    cell: (lead) => (
      <span className="whitespace-nowrap text-ink-muted">
        {formatDhakaDateOnly(lead.createdAt)}
      </span>
    ),
  },
];

export default async function AdminLeadsPage({
  searchParams,
}: AdminLeadsPageProps) {
  await requireAdminPage();
  const resolvedSearchParams = await searchParams;
  const filters = parseLeadFilters(resolvedSearchParams);
  const moreFiltersOn =
    [filters.source, filters.tag, filters.followUp, filters.from, filters.to].filter(Boolean)
      .length + (filters.sort && filters.sort !== "newest" ? 1 : 0);
  const page = parseLeadsPageParam(resolvedSearchParams.page);

  const { leads, totalCount } = await listLeadsPage(
    filters,
    page,
    LEADS_PAGE_SIZE,
  );
  const totalPages = Math.max(1, Math.ceil(totalCount / LEADS_PAGE_SIZE));
  const hasFilters = Object.keys(filters).some((key) => key !== "sort");

  const csvHref = `/admin/leads/export?${leadsQueryString(filters)}`;

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Leads"
        description="Every lead from the website forms and your own outreach. Times are Asia/Dhaka."
        actions={
          <>
            <Link
              href="/admin/leads/import"
              className={adminButtonClass({ variant: "secondary" })}
            >
              <ImportIcon className="size-4" />
              Import
            </Link>
            <a
              href={csvHref}
              className={adminButtonClass({ variant: "secondary" })}
            >
              <DownloadIcon className="size-4" />
              Download CSV
            </a>
            <Link href="/admin/leads/new" className={adminButtonClass()}>
              <PlusIcon className="size-4" />
              Add lead
            </Link>
          </>
        }
      />

      <div className="mb-4">
        <LeadsViewTabs active="table" />
      </div>

      <FilterBar
        clearHref="/admin/leads"
        moreActiveCount={moreFiltersOn}
        more={
          <>
            <Field label="Source" htmlFor="leads-source" className="lg:w-48">
              <select
                id="leads-source"
                name="source"
                defaultValue={filters.source ?? ""}
                className={selectClass}
              >
                <option value="">All</option>
                {SOURCE_VALUES.map((source) => (
                  <option key={source} value={source}>
                    {SOURCE_LABELS[source]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tag" htmlFor="leads-tag" className="lg:w-48">
              <select id="leads-tag" name="tag" defaultValue={filters.tag ?? ""} className={selectClass}>
                <option value="">Any</option>
                {LEAD_TAG_VALUES.map((tag) => (
                  <option key={tag} value={tag}>
                    {tagLabel(tag)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Follow-up"
              htmlFor="leads-follow-up"
              className="lg:w-56"
            >
              <select
                id="leads-follow-up"
                name="followUp"
                defaultValue={filters.followUp ?? ""}
                className={selectClass}
              >
                <option value="">Any</option>
                {FOLLOW_UP_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="From" htmlFor="leads-from" className="lg:w-40">
              <input
                id="leads-from"
                type="date"
                name="from"
                defaultValue={filters.from ?? ""}
                className={inputClass}
              />
            </Field>
            <Field label="To" htmlFor="leads-to" className="lg:w-40">
              <input
                id="leads-to"
                type="date"
                name="to"
                defaultValue={filters.to ?? ""}
                className={inputClass}
              />
            </Field>
            <Field label="Sort" htmlFor="leads-sort" className="lg:w-44">
              <select
                id="leads-sort"
                name="sort"
                defaultValue={filters.sort ?? "newest"}
                className={selectClass}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </>
        }
      >
        <Field
          label="Search"
          htmlFor="leads-q"
          className="sm:col-span-2 lg:w-64"
        >
          <input
            id="leads-q"
            type="search"
            name="q"
            defaultValue={filters.q ?? ""}
            placeholder="Name, email, company or website"
            className={inputClass}
          />
        </Field>
        <Field label="Stage" htmlFor="leads-status" className="lg:w-40">
          <select
            id="leads-status"
            name="status"
            defaultValue={filters.status ?? ""}
            className={selectClass}
          >
            <option value="">All</option>
            {STATUS_VALUES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Channel" htmlFor="leads-channel" className="lg:w-40">
          <select
            id="leads-channel"
            name="channel"
            defaultValue={filters.channel ?? ""}
            className={selectClass}
          >
            <option value="">All</option>
            {CHANNEL_VALUES.map((channel) => (
              <option key={channel} value={channel}>
                {CHANNEL_LABELS[channel]}
              </option>
            ))}
          </select>
        </Field>
      </FilterBar>

      <Card className="mt-4 overflow-hidden" as="div">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-3">
          <p className="text-sm text-ink-muted">
            <span className="font-semibold text-ink">{totalCount}</span>{" "}
            {totalCount === 1 ? "lead" : "leads"} found.
          </p>
        </div>
        <DataTable
          columns={COLUMNS}
          rows={leads}
          rowKey={(lead) => lead.id}
          caption="Leads"
          minWidthClass="md:min-w-[960px]"
          empty={
            hasFilters ? (
              <EmptyState
                title="No leads match these filters."
                description="Try a wider date range or clear the filters."
                action={
                  <Link
                    href="/admin/leads"
                    className={adminButtonClass({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    Clear filters
                  </Link>
                }
              />
            ) : (
              <EmptyState
                title="No leads yet."
                description="Website form submissions appear here automatically. You can also add a lead by hand or import a CSV."
                action={
                  <Link
                    href="/admin/leads/new"
                    className={adminButtonClass({ size: "sm" })}
                  >
                    Add lead
                  </Link>
                }
              />
            )
          }
        />
        <Pagination
          page={page}
          totalPages={totalPages}
          hrefForPage={(target) =>
            `/admin/leads?${leadsQueryString(filters, { page: String(target) })}`
          }
        />
      </Card>
    </AdminPage>
  );
}
