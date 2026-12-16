import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PostEditor } from "@/components/admin/blog/post-editor";
import { Badge } from "@/components/admin/ui/badge";
import { AdminPage, PageHeader } from "@/components/admin/ui/page";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { getPostById, isPostPublic, listCategories } from "@/lib/blog/posts-repository";
import { blogPostIdSchema } from "@/lib/blog/validation";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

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
  await requireAdminPage();
  const { id } = await params;
  const { created } = await searchParams;
  if (!blogPostIdSchema.safeParse(id).success) notFound();

  const [post, categories] = await Promise.all([getPostById(id), listCategories()]);
  if (!post) notFound();

  const live = isPostPublic(post);

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Edit post"
        back={{ href: "/admin/blog", label: "All posts" }}
        meta={
          live ? (
            <a
              href={`/blog/${post.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-action hover:underline"
            >
              View live post
            </a>
          ) : (
            <Badge tone="muted">Not live</Badge>
          )
        }
      />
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
    </AdminPage>
  );
}
