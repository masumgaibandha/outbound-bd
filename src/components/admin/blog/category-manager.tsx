"use client";

import { useActionState } from "react";

import { SessionExpiredNotice, isSessionExpiredMessage } from "@/components/admin/auth/session-expired-notice";
import { createCategoryAction, deleteCategoryAction } from "@/app/admin/(panel)/blog/actions";
import type { BlogCategoryRecord } from "@/lib/blog/posts-repository";
import { MAX_CATEGORY_NAME_LENGTH } from "@/lib/blog/validation";

const initialState = { ok: true, message: "" };

export function CategoryManager({ categories }: { categories: BlogCategoryRecord[] }) {
  const [addState, addAction, isAdding] = useActionState(createCategoryAction, initialState);

  return (
    <div className="px-5 py-4">
      {categories.length === 0 ? (
        <p className="text-sm text-ink-muted">No categories yet.</p>
      ) : (
        <ul className="divide-y divide-hairline">
          {categories.map((category) => (
            <CategoryRow key={category.slug} category={category} />
          ))}
        </ul>
      )}
      <form action={addAction} className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="new-category-name" className="sr-only">
          New category name
        </label>
        <input
          id="new-category-name"
          name="name"
          required
          maxLength={MAX_CATEGORY_NAME_LENGTH}
          placeholder="New category"
          className="h-10 rounded-lg border border-hairline bg-surface px-3 text-sm text-ink focus:border-action focus:outline-none focus:ring-2 focus:ring-action/20"
        />
        <button
          type="submit"
          disabled={isAdding}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-action px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-action-hover disabled:opacity-55"
        >
          {isAdding ? "Adding..." : "Add category"}
        </button>
        {isSessionExpiredMessage(addState.message) ? (
          <SessionExpiredNotice />
        ) : addState.message ? (
          <span className={`text-sm ${addState.ok ? "text-success" : "text-error"}`}>{addState.message}</span>
        ) : null}
      </form>
    </div>
  );
}

function CategoryRow({ category }: { category: BlogCategoryRecord }) {
  const [state, action, isDeleting] = useActionState(deleteCategoryAction.bind(null, category.slug), initialState);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span>
        {category.name} <span className="text-xs text-ink-muted">({category.slug})</span>
      </span>
      <form
        action={() => {
          if (window.confirm(`Delete the "${category.name}" category?`)) action();
        }}
        className="flex items-center gap-2"
      >
        {isSessionExpiredMessage(state.message) ? (
          <SessionExpiredNotice className="text-xs" />
        ) : !state.ok && state.message ? (
          <span className="text-xs text-error">{state.message}</span>
        ) : null}
        <button
          type="submit"
          disabled={isDeleting}
          className="inline-flex h-7 items-center rounded-lg border border-error/30 bg-surface px-2 text-xs font-medium text-error transition-colors hover:bg-error/5 disabled:opacity-55"
        >
          Delete
        </button>
      </form>
    </li>
  );
}
