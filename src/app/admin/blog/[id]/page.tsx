import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PostEditor } from "@/components/admin/blog/post-editor";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { getPostById, isPostPublic, listCategories } from "@/lib/blog/posts-repository";
import { blogPostIdSchema } from "@/lib/blog/validation";

export const metadata: Metadata = {
  title: "Edit post",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface EditBlogPostPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EditBlogPostPage({ params, searchParams }: EditBlogPostPageProps) {
  const { id } = await params;
  const { created } = await searchParams;
  if (!blogPostIdSchema.safeParse(id).success) notFound();

  const [post, categories] = await Promise.all([getPostById(id), listCategories()]);
  if (!post) notFound();

  const live = isPostPublic(post);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <Link href="/admin/blog" className="text-sm text-gray-600 hover:text-blue-600">
        &larr; All posts
      </Link>
      <div className="mt-2 flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-semibold">Edit post</h1>
        {live ? (
          <a
            href={`/blog/${post.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-blue-700 hover:underline"
          >
            View live post
          </a>
        ) : (
          <span className="text-sm text-gray-500">Not live</span>
        )}
      </div>
      <PostEditor
        postId={post.id}
        categories={categories}
        notice={created === "1" ? "Post created." : undefined}
        initialValues={{
          title: post.title,
          slug: post.slug,
          summary: post.summary,
          categorySlug: post.categorySlug,
          status: post.status,
          publishedOn: utcInstantToDhakaDateOnly(post.publishedAt),
          coverImageUrl: post.coverImageUrl ?? "",
          coverImageAlt: post.coverImageAlt ?? "",
          body: post.body,
          metaTitle: post.metaTitle ?? "",
          ogImageUrl: post.ogImageUrl ?? "",
        }}
      />
    </main>
  );
}
