"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import {
  createCategory,
  deleteCategory,
  deletePost,
  getPostById,
  savePost,
  type BlogCategoryRecord,
} from "@/lib/blog/posts-repository";
import { blogCategoryNameSchema, blogPostIdSchema, blogPostInputSchema, blogSlugSchema } from "@/lib/blog/validation";

/*
 * Every action here calls `authorizeAgencyAdminAction()` first (sign-in
 * session + same-origin check, shared with leads/clients/payments). Nothing below
 * that check runs for an unauthorized or cross-origin caller.
 */

export interface BlogActionResult {
  ok: boolean;
  message: string;
}

export interface CategoryActionResult extends BlogActionResult {
  category?: BlogCategoryRecord;
}

const SAVE_FAILURE_MESSAGES = {
  "slug-taken": "Another post already uses this slug. Choose a different one.",
  "unknown-category": "Choose a category from the list.",
  "not-found": "Post not found. It may have been deleted.",
} as const;

/** Public pages that can show a post: the list, the article itself (old and new slug), and its category's related posts. */
function revalidatePublicBlog(...slugs: (string | undefined)[]) {
  revalidatePath("/blog");
  for (const slug of new Set(slugs)) {
    if (slug) revalidatePath(`/blog/${slug}`);
  }
}

/**
 * Creates (`id === null`, bound by the "new post" editor) or updates a
 * post. A successful create redirects to the new post's own editor URL so
 * a second Save updates instead of creating a duplicate.
 */
export async function savePostAction(
  id: string | null,
  _prevState: BlogActionResult,
  formData: FormData,
): Promise<BlogActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  if (id !== null && !blogPostIdSchema.safeParse(id).success) {
    return { ok: false, message: "Invalid post." };
  }

  const parsed = blogPostInputSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    summary: formData.get("summary"),
    categorySlug: formData.get("categorySlug"),
    status: formData.get("status"),
    publishedOn: formData.get("publishedOn"),
    coverImageUrl: formData.get("coverImageUrl"),
    coverImageAlt: formData.get("coverImageAlt"),
    body: formData.get("body") ?? "",
    metaTitle: formData.get("metaTitle"),
    ogImageUrl: formData.get("ogImageUrl"),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please fix the errors below." };
  }

  const previous = id ? await getPostById(id) : null;
  const result = await savePost(id, parsed.data);
  if (!result.ok) return { ok: false, message: SAVE_FAILURE_MESSAGES[result.reason] };

  revalidatePath("/admin/blog");
  revalidatePath(`/admin/blog/${result.post.id}`);
  revalidatePublicBlog(previous?.slug, result.post.slug);

  if (id === null) redirect(`/admin/blog/${result.post.id}?created=1`);

  return { ok: true, message: "Post saved." };
}

/** Always returns to the post list, whether called from the list or from the editor. */
export async function deletePostAction(id: string): Promise<BlogActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  if (!blogPostIdSchema.safeParse(id).success) return { ok: false, message: "Invalid post." };

  const deleted = await deletePost(id);
  if (!deleted) return { ok: false, message: "Post not found. It may already be deleted." };

  revalidatePath("/admin/blog");
  revalidatePublicBlog(deleted.slug);

  redirect("/admin/blog?deleted=1");
}

export async function createCategoryAction(
  _prevState: CategoryActionResult,
  formData: FormData,
): Promise<CategoryActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  const parsed = blogCategoryNameSchema.safeParse(formData.get("name"));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid name." };

  const result = await createCategory(parsed.data);
  if (!result.ok) return { ok: false, message: "Use at least one letter or number in the name." };

  revalidatePath("/admin/blog");

  return {
    ok: true,
    message: result.alreadyExisted ? `"${result.category.name}" already exists.` : `Added "${result.category.name}".`,
    category: result.category,
  };
}

export async function deleteCategoryAction(slug: string): Promise<BlogActionResult> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) return authorized;

  if (!blogSlugSchema.safeParse(slug).success) return { ok: false, message: "Invalid category." };

  const result = await deleteCategory(slug);
  if (!result.ok) {
    return {
      ok: false,
      message: result.reason === "in-use" ? "Posts still use this category. Move them first." : "Category not found.",
    };
  }

  revalidatePath("/admin/blog");
  revalidatePath("/blog");
  return { ok: true, message: "Category deleted." };
}
