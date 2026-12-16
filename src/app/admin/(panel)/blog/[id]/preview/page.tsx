import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BlogArticle } from "@/components/blog/blog-article";
import { getCategoryNameMap, getPostById, isPostPublic } from "@/lib/blog/posts-repository";
import { blogPostIdSchema } from "@/lib/blog/validation";
import { toArticleData } from "@/lib/blog/view";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Preview post",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** The saved post (draft or not) in the real article layout. Behind the `/admin` sign-in like every page here. */
export default async function PreviewBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  if (!blogPostIdSchema.safeParse(id).success) notFound();

  const [post, categoryNames] = await Promise.all([getPostById(id), getCategoryNameMap()]);
  if (!post) notFound();

  return (
    <div className="bg-canvas">
      <p className="border-b border-accent-ink/15 bg-accent px-4 py-2 text-center text-sm text-accent-ink">
        Preview · {isPostPublic(post) ? "This post is live." : post.status === "DRAFT" ? "Draft, not public." : "Scheduled, not public yet."}{" "}
        <Link href={`/admin/blog/${post.id}`} className="font-medium underline">
          Back to editor
        </Link>
      </p>
      <BlogArticle post={toArticleData(post, categoryNames)} />
    </div>
  );
}
