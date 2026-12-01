"use client";

import { useActionState } from "react";

import { createCategoryAction, deleteCategoryAction } from "@/app/admin/blog/actions";
import type { BlogCategoryRecord } from "@/lib/blog/posts-repository";
import { MAX_CATEGORY_NAME_LENGTH } from "@/lib/blog/validation";

const initialState = { ok: true, message: "" };

export function CategoryManager({ categories }: { categories: BlogCategoryRecord[] }) {
  const [addState, addAction, isAdding] = useActionState(createCategoryAction, initialState);

  return (
    <div className="mt-3 rounded-lg border border-gray-200 bg-white p-4">
      {categories.length === 0 ? (
        <p className="text-sm text-gray-600">No categories yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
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
          className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
        />
        <button
          type="submit"
          disabled={isAdding}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {isAdding ? "Adding..." : "Add category"}
        </button>
        {addState.message ? (
          <span className={`text-sm ${addState.ok ? "text-green-700" : "text-red-700"}`}>{addState.message}</span>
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
        {category.name} <span className="text-xs text-gray-500">({category.slug})</span>
      </span>
      <form
        action={() => {
          if (window.confirm(`Delete the "${category.name}" category?`)) action();
        }}
        className="flex items-center gap-2"
      >
        {!state.ok && state.message ? <span className="text-xs text-red-700">{state.message}</span> : null}
        <button
          type="submit"
          disabled={isDeleting}
          className="rounded-md border border-red-300 px-2 py-0.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
        >
          Delete
        </button>
      </form>
    </li>
  );
}
