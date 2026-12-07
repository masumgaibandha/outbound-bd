import type { InfrastructureContent } from "@/lib/site-content/infrastructure";

/**
 * Sending workspace capacity: how many of Outbound BD's ReachInbox
 * workspaces and how much of the shared active lead pool are taken, and
 * whether the public add-on is open or shows the waitlist. Pure and
 * client-safe; the usage figures come from `capacity-repository.ts`.
 *
 * - Workspaces for clients = total minus the ones reserved for Outbound BD.
 * - A client uses one when its "Sending workspace" is assigned and it isn't
 *   Ended (an ended client has given its workspace back).
 * - The lead pool counts as full once what is left is smaller than one
 *   standard workspace allocation (`workspaceActiveLeads`, 5,000 by
 *   default): a new client couldn't get its leads.
 * - The manual "pause add-on" switch closes the add-on whatever the counts.
 *
 * Only the add-on closes. Inboxes and domains are always offered.
 */

export interface WorkspaceUsage {
  /** Clients with an assigned workspace that aren't Ended. */
  workspacesUsed: number;
  /** Sum of those clients' allocated active leads. */
  leadsAllocated: number;
}

export type WorkspaceClosedReason = "paused" | "workspaces-full" | "lead-pool-full";

export interface WorkspaceCapacity extends WorkspaceUsage {
  /** Total minus reserved: the most clients can have. */
  workspacesForClients: number;
  activeLeadPool: number;
  workspacesFull: boolean;
  leadPoolFull: boolean;
  paused: boolean;
  /** The public add-on is open: not paused, and neither workspaces nor the lead pool is full. */
  addonAvailable: boolean;
  /** Every reason it is closed, most decisive first. Empty when open. */
  closedReasons: WorkspaceClosedReason[];
}

export const EMPTY_WORKSPACE_USAGE: WorkspaceUsage = { workspacesUsed: 0, leadsAllocated: 0 };

export function computeWorkspaceCapacity(settings: InfrastructureContent, usage: WorkspaceUsage): WorkspaceCapacity {
  const workspacesForClients = Math.max(0, settings.totalWorkspaces - settings.reservedWorkspaces);
  const workspacesFull = usage.workspacesUsed >= workspacesForClients;
  const leadPoolFull = settings.activeLeadPool - usage.leadsAllocated < settings.workspaceActiveLeads;
  const paused = settings.addonPaused;

  const closedReasons: WorkspaceClosedReason[] = [];
  if (paused) closedReasons.push("paused");
  if (workspacesFull) closedReasons.push("workspaces-full");
  if (leadPoolFull) closedReasons.push("lead-pool-full");

  return {
    ...usage,
    workspacesForClients,
    activeLeadPool: settings.activeLeadPool,
    workspacesFull,
    leadPoolFull,
    paused,
    addonAvailable: closedReasons.length === 0,
    closedReasons,
  };
}

export const CLOSED_REASON_LABELS: Record<WorkspaceClosedReason, string> = {
  paused: "Paused by hand",
  "workspaces-full": "All client workspaces are in use",
  "lead-pool-full": "Not enough active leads left for another workspace",
};
