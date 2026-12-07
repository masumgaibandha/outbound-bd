import "server-only";

import { computeWorkspaceCapacity, type WorkspaceCapacity, type WorkspaceUsage } from "@/lib/infrastructure/capacity";
import { Client } from "@/lib/models/client";
import { connectToDatabase } from "@/lib/mongoose";
import { getSiteContentAdminView } from "@/lib/site-content/admin";

/** Clients holding a workspace right now: assigned, and not Ended. */
export const WORKSPACE_HOLDER_FILTER = {
  "sendingWorkspace.assigned": true,
  status: { $ne: "ENDED" },
} as const;

/** How many workspaces clients hold and how many active leads they are allocated. Uncached. */
export async function getWorkspaceUsage(): Promise<WorkspaceUsage> {
  await connectToDatabase();
  const [row] = await Client.aggregate<{ count: number; leads: number }>([
    { $match: WORKSPACE_HOLDER_FILTER },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        leads: { $sum: { $ifNull: ["$sendingWorkspace.activeLeads", 0] } },
      },
    },
  ]);
  return { workspacesUsed: row?.count ?? 0, leadsAllocated: row?.leads ?? 0 };
}

/** For `/admin`: the saved settings (uncached) and live usage, combined. */
export async function getAdminWorkspaceCapacity(): Promise<WorkspaceCapacity> {
  const [view, usage] = await Promise.all([getSiteContentAdminView("infrastructure"), getWorkspaceUsage()]);
  return computeWorkspaceCapacity(view.values, usage);
}
