import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/admin/ui/badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { ArrowLeftIcon } from "@/components/admin/ui/icons";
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
      {/* The admin's own strip over the real article: which version this is, and the way back. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-hairline bg-canvas-alt px-4 py-3 sm:px-6 lg:px-10">
        <p className="text-[0.68rem] font-semibold tracking-[0.18em] text-ink-muted uppercase">Preview</p>
        <Badge tone={isPostPublic(post) ? "success" : "muted"}>
          {isPostPublic(post) ? "This post is live." : post.status === "DRAFT" ? "Draft, not public." : "Scheduled, not public yet."}
        </Badge>
        <span className="text-xs text-ink-muted">The last saved version.</span>
        <Link href={`/admin/blog/${post.id}`} className={adminButtonClass({ variant: "secondary", size: "sm", className: "ml-auto" })}>
          <ArrowLeftIcon className="size-4" />
          Back to editor
        </Link>
      </div>
      <BlogArticle post={toArticleData(post, categoryNames)} />
    </div>
  );
}
