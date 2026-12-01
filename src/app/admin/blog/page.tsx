import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { CategoryManager } from "@/components/admin/blog/category-manager";
import { DeletePostButton } from "@/components/admin/blog/delete-post-button";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { getCategoryNameMap, isPostPublic, listCategories, listPostsForAdmin } from "@/lib/blog/posts-repository";

export const metadata: Metadata = {
  title: "Blog",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminBlogPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminBlogPage({ searchParams }: AdminBlogPageProps) {
  const { deleted } = await searchParams;
  const [posts, categories, categoryNames] = await Promise.all([
    listPostsForAdmin(),
    listCategories(),
    getCategoryNameMap(),
  ]);
  const now = new Date();

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Blog posts</h1>
        <Link
          href="/admin/blog/new"
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add post
        </Link>
      </div>

      {deleted === "1" ? (
        <p role="status" className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
          Post deleted.
        </p>
      ) : null}

      {posts.length === 0 ? (
        <p className="mt-6 rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">
          No posts yet. Add your first post.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2">Cover</th>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Publish date</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {posts.map((post) => {
                const live = isPostPublic(post, now);
                const scheduled = post.status === "PUBLISHED" && !live;
                return (
                  <tr key={post.id} className="align-middle hover:bg-gray-50">
                    <td className="px-3 py-2">
                      {post.coverImageUrl ? (
                        <Image
                          src={post.coverImageUrl}
                          alt=""
                          width={72}
                          height={45}
                          unoptimized
                          className="h-[45px] w-[72px] rounded object-cover"
                        />
                      ) : (
                        <div className="h-[45px] w-[72px] rounded bg-gray-100" aria-hidden="true" />
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <Link href={`/admin/blog/${post.id}`} className="font-medium text-blue-700 hover:underline">
                        {post.title}
                      </Link>
                      <div className="text-xs text-gray-500">
                        /blog/{post.slug} · {categoryNames.get(post.categorySlug) ?? post.categorySlug}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          post.status === "PUBLISHED" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {post.status === "PUBLISHED" ? "Published" : "Draft"}
                      </span>
                      {scheduled ? <span className="ml-1 text-xs text-amber-700">Scheduled</span> : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-gray-700">
                      {utcInstantToDhakaDateOnly(post.publishedAt)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                        <Link href={`/admin/blog/${post.id}`} className="text-blue-700 hover:underline">
                          Edit
                        </Link>
                        <a
                          href={`/admin/blog/${post.id}/preview`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-700 hover:underline"
                        >
                          Preview
                        </a>
                        {live ? (
                          <a href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                            View
                          </a>
                        ) : (
                          <span className="text-gray-400" title="Not live yet">
                            View
                          </span>
                        )}
                        <DeletePostButton postId={post.id} size="sm" />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="mt-10 max-w-xl" aria-labelledby="categories-heading">
        <h2 id="categories-heading" className="text-base font-semibold">
          Categories
        </h2>
        <p className="mt-1 text-sm text-gray-600">Add categories here or from the post editor. A category in use can&apos;t be deleted.</p>
        <CategoryManager categories={categories} />
      </section>
    </main>
  );
}
