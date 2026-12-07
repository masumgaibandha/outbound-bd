import "server-only";

import { revalidatePath, updateTag } from "next/cache";

import { WORKSPACE_CAPACITY_TAG } from "@/lib/infrastructure/tags";
import { SITE_CONTENT_REGISTRY } from "@/lib/site-content/registry";

/**
 * After a change that can open or close the workspace add-on (a client's
 * workspace assigned or released, its leads changed, its status changed):
 * drops the cached usage and refreshes the static pages that show the
 * add-on, plus the admin pages that show the counts. Server Actions only,
 * like every `updateTag()` call.
 */
export function refreshWorkspaceCapacity(): void {
  updateTag(WORKSPACE_CAPACITY_TAG);
  for (const path of SITE_CONTENT_REGISTRY.infrastructure.paths) revalidatePath(path);
  revalidatePath("/admin");
  revalidatePath("/admin/content/infrastructure");
}
