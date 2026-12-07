import Link from "next/link";

import { Badge } from "@/components/admin/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/page";
import { StatCard } from "@/components/admin/ui/stat-card";
import { CLOSED_REASON_LABELS, type WorkspaceCapacity } from "@/lib/infrastructure/capacity";
import { formatLeadCount } from "@/lib/site-content/infrastructure";

/**
 * "Workspaces used X of 18" and "Active leads allocated X of 100,000", with
 * whether the public add-on is open or showing the waitlist (and why).
 * Shown on the dashboard and the infrastructure editor.
 */
export function WorkspaceCapacityCard({
  capacity,
  showEditLink = false,
}: {
  capacity: WorkspaceCapacity;
  showEditLink?: boolean;
}) {
  return (
    <Card>
      <CardHeader
        title="Sending workspaces"
        description="Clients with an assigned workspace, Ended clients excluded."
        actions={
          showEditLink ? (
            <Link href="/admin/content/infrastructure" className="text-sm font-medium text-action hover:underline">
              Capacity settings
            </Link>
          ) : undefined
        }
      />
      <CardBody className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard
            label="Workspaces used"
            value={
              <>
                <span data-testid="workspaces-used">{capacity.workspacesUsed}</span>
                <span className="text-lg font-normal text-ink-muted"> of {capacity.workspacesForClients}</span>
              </>
            }
            hint="Total minus the ones reserved for Outbound BD"
          />
          <StatCard
            label="Active leads allocated"
            value={
              <>
                <span data-testid="leads-allocated">{formatLeadCount(capacity.leadsAllocated)}</span>
                <span className="text-lg font-normal text-ink-muted"> of {formatLeadCount(capacity.activeLeadPool)}</span>
              </>
            }
            hint="Shared active lead pool"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="workspace-addon-status">
          {capacity.addonAvailable ? (
            <>
              <Badge tone="success">Add-on open</Badge>
              <span className="text-ink-muted">The public pages offer the workspace add-on.</span>
            </>
          ) : (
            <>
              <Badge tone="error">Waitlist showing</Badge>
              <span className="text-ink-muted">
                {capacity.closedReasons.map((reason) => CLOSED_REASON_LABELS[reason]).join(". ")}.
              </span>
            </>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
