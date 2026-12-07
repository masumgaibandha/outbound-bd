import "server-only";

import { unstable_cache } from "next/cache";

import { computeWorkspaceCapacity, EMPTY_WORKSPACE_USAGE, type WorkspaceUsage } from "@/lib/infrastructure/capacity";
import { getWorkspaceUsage } from "@/lib/infrastructure/capacity-repository";
import { WORKSPACE_CAPACITY_TAG } from "@/lib/infrastructure/tags";
import {
  SITE_CONTENT_BUILD_READ_TIMEOUT_MS,
  SITE_CONTENT_READ_TIMEOUT_MS,
  getSiteContent,
} from "@/lib/site-content/get-site-content";
import type { InfrastructureContent } from "@/lib/site-content/infrastructure";
import { siteContentTag } from "@/lib/site-content/registry";

async function readUsageWithTimeout(): Promise<WorkspaceUsage> {
  const timeoutMs =
    process.env.NEXT_PHASE === "phase-production-build" ? SITE_CONTENT_BUILD_READ_TIMEOUT_MS : SITE_CONTENT_READ_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([getWorkspaceUsage(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export interface PublicInfrastructure {
  infrastructure: InfrastructureContent;
  /** The sending workspace add-on is open. `false` shows the waitlist instead. */
  workspaceAvailable: boolean;
}

/**
 * What the public infrastructure section needs: the block's values and
 * whether the workspace add-on is open. Never throws.
 *
 * Cached like `getSiteContent()`, so /pricing and the service page stay
 * static. Tagged with the block's own tag (a save or reset from
 * `/admin/content/infrastructure` refreshes it) and `workspace-capacity`
 * (a client's workspace or status change refreshes it; see
 * `refresh-workspace-capacity.ts`).
 *
 * If the client counts can't be read (no database, an error, a slow read),
 * only the manual pause switch decides: the add-on stays open unless it is
 * paused. Failed reads are not cached.
 */
export async function getPublicInfrastructure(): Promise<PublicInfrastructure> {
  const infrastructure = await getSiteContent("infrastructure");

  let usage = EMPTY_WORKSPACE_USAGE;
  if (process.env.MONGODB_URI) {
    try {
      usage = await unstable_cache(readUsageWithTimeout, ["workspace-usage"], {
        tags: [WORKSPACE_CAPACITY_TAG, siteContentTag("infrastructure")],
      })();
    } catch (error) {
      console.error("[infrastructure] Could not read workspace usage, using the pause switch only.", error);
    }
  }

  return { infrastructure, workspaceAvailable: computeWorkspaceCapacity(infrastructure, usage).addonAvailable };
}
