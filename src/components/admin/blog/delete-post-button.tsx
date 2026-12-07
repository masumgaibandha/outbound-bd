"use client";

import { useActionState } from "react";

import { deletePostAction } from "@/app/admin/blog/actions";

const initialState = { ok: true, message: "" };

/** Delete with a `window.confirm()` step. The Server Action re-checks auth and origin regardless. */
export function DeletePostButton({ postId, size = "md" }: { postId: string; size?: "sm" | "md" }) {
  const [state, action, isDeleting] = useActionState(deletePostAction.bind(null, postId), initialState);

  return (
    <form
      action={() => {
        if (window.confirm("Delete this post? This cannot be undone.")) action();
      }}
      className="inline-flex items-center gap-2"
    >
      <button
        type="submit"
        disabled={isDeleting}
        className={`inline-flex items-center justify-center rounded-lg border border-error/30 bg-surface font-medium text-error transition-colors hover:bg-error/5 disabled:opacity-55 ${
          size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1.5 text-sm"
        }`}
      >
        {isDeleting ? "Deleting..." : "Delete"}
      </button>
      {!state.ok && state.message ? <span className="text-xs text-error">{state.message}</span> : null}
    </form>
  );
}
