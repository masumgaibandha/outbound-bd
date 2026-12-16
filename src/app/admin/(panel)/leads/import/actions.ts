"use server";

import { revalidatePath } from "next/cache";

import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import {
  importRequestSchema,
  type ImportCounts,
  type ImportPreview,
} from "@/lib/agency-admin/lead-import";
import {
  commitLeadImport,
  previewLeadImport,
  undoLeadImport,
} from "@/lib/agency-admin/lead-import-repository";

/*
 * The CSV import's actions. Each one calls `authorizeAgencyAdminAction()`
 * first (sign-in session + same-origin), like every other /admin action, and
 * re-validates the whole request: the browser only reads and maps the
 * file, it never decides what gets written.
 */

export type PreviewImportResult =
  { ok: true; preview: ImportPreview } | { ok: false; message: string };
export type CommitImportResult =
  | {
      ok: true;
      batchId: string;
      counts: ImportCounts;
      createdCount: number;
      filledCount: number;
    }
  | { ok: false; message: string };
export interface UndoImportResult {
  ok: boolean;
  message: string;
}

function revalidateLeads() {
  revalidatePath("/admin/leads");
  revalidatePath("/admin/leads/board");
  revalidatePath("/admin/leads/import");
  revalidatePath("/admin");
}

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "The import request isn't valid.";
}

export async function previewImportAction(
  request: unknown,
): Promise<PreviewImportResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const parsed = importRequestSchema.safeParse(request);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

  try {
    return { ok: true, preview: await previewLeadImport(parsed.data) };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "lead_import_preview_failed",
        errorCode: error instanceof Error ? error.name : "UNKNOWN",
      }),
    );
    return { ok: false, message: "Couldn't check the file. Please try again." };
  }
}

export async function commitImportAction(
  request: unknown,
): Promise<CommitImportResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const parsed = importRequestSchema.safeParse(request);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

  try {
    const result = await commitLeadImport(parsed.data, authorized.actor);
    revalidateLeads();
    return { ok: true, ...result };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "lead_import_commit_failed",
        errorCode: error instanceof Error ? error.name : "UNKNOWN",
      }),
    );
    revalidateLeads();
    return {
      ok: false,
      message:
        "The import stopped partway. Check Recent imports below: you can undo what it added and try again.",
    };
  }
}

/** Bound to a batch id and used with useActionState, which passes (prevState, formData): neither is needed here. */
export async function undoImportAction(batchId: string): Promise<UndoImportResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  if (typeof batchId !== "string" || batchId.length > 64)
    return { ok: false, message: "Invalid import." };

  const result = await undoLeadImport(batchId, authorized.actor);
  if (!result.ok) {
    return {
      ok: false,
      message:
        result.reason === "already-undone"
          ? "This import was already undone."
          : "Import not found.",
    };
  }
  revalidateLeads();
  const kept =
    result.kept > 0 ? ` Kept ${result.kept} you've worked on since.` : "";
  return {
    ok: true,
    message: `Undone: removed ${result.removed} lead${result.removed === 1 ? "" : "s"}.${kept}`,
  };
}
