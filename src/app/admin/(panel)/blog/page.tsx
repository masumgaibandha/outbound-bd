import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { CategoryManager } from "@/components/admin/blog/category-manager";
import { DeletePostButton } from "@/components/admin/blog/delete-post-button";
import { Badge } from "@/components/admin/ui/badge";
import { adminButtonClass } from "@/components/admin/ui/button";
import { DataTable, type DataTableColumn } from "@/components/admin/ui/data-table";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { BlogIcon, PlusIcon } from "@/components/admin/ui/icons";
import { AdminPage, Card, CardHeader, PageHeader } from "@/components/admin/ui/page";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { getCategoryNameMap, isPostPublic, listCategories, listPostsForAdmin } from "@/lib/blog/posts-repository";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "Blog",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface AdminBlogPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

type PostRow = Awaited<ReturnType<typeof listPostsForAdmin>>[number];

const actionLink = "font-medium text-action hover:underline";

export default async function AdminBlogPage({ searchParams }: AdminBlogPageProps) {
  await requireAdminPage();
  const { deleted } = await searchParams;
  const [posts, categories, categoryNames] = await Promise.all([
    listPostsForAdmin(),
    listCategories(),
    getCategoryNameMap(),
  ]);
  const now = new Date();

  const columns: DataTableColumn<PostRow>[] = [
    {
      key: "cover",
      header: "Cover",
      hideOnMobile: true,
      cell: (post) =>
        post.coverImageUrl ? (
          <Image
            src={post.coverImageUrl}
            alt=""
            width={72}
            height={45}
            unoptimized
            className="h-[45px] w-[72px] rounded-md object-cover"
          />
        ) : (
          <div className="h-[45px] w-[72px] rounded-md bg-canvas-alt" aria-hidden="true" />
        ),
    },
    {
      key: "title",
      header: "Title",
      primary: true,
      cell: (post) => (
        <div className="min-w-0">
          <Link href={`/admin/blog/${post.id}`} className="font-semibold text-ink hover:text-action">
            {post.title}
          </Link>
          <p className="truncate text-xs text-ink-muted">
            /blog/{post.slug} · {categoryNames.get(post.categorySlug) ?? post.categorySlug}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (post) => {
        const scheduled = post.status === "PUBLISHED" && !isPostPublic(post, now);
        return (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <Badge tone={post.status === "PUBLISHED" ? "success" : "muted"}>
              {post.status === "PUBLISHED" ? "Published" : "Draft"}
            </Badge>
            {scheduled ? <Badge tone="accent">Scheduled</Badge> : null}
          </span>
        );
      },
    },
    {
      key: "date",
      header: "Publish date",
      cell: (post) => <span className="whitespace-nowrap text-ink-muted">{utcInstantToDhakaDateOnly(post.publishedAt)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      cell: (post) => (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link href={`/admin/blog/${post.id}`} className={actionLink}>
            Edit
          </Link>
          <a href={`/admin/blog/${post.id}/preview`} target="_blank" rel="noopener noreferrer" className={actionLink}>
            Preview
          </a>
          {isPostPublic(post, now) ? (
            <a href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer" className={actionLink}>
              View
            </a>
          ) : (
            <span className="font-medium text-ink-muted/60" title="Not live yet">
              View
            </span>
          )}
          <DeletePostButton postId={post.id} size="sm" />
        </div>
      ),
    },
  ];

  return (
    <AdminPage width="wide">
      <PageHeader
        title="Blog posts"
        description="Drafts stay private. A published post with a future date goes live on that date."
        actions={
          <Link href="/admin/blog/new" className={adminButtonClass()}>
            <PlusIcon className="size-4" />
            Add post
          </Link>
        }
      />

      {deleted === "1" ? (
        <p role="status" className="mb-4 rounded-lg border border-success/25 bg-success/5 px-4 py-3 text-sm text-success">
          Post deleted.
        </p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6">
        <Card>
          <DataTable
            columns={columns}
            rows={posts}
            rowKey={(post) => post.id}
            caption="Blog posts"
            minWidthClass="md:min-w-[760px]"
            empty={<EmptyState icon={<BlogIcon />} title="No posts yet. Add your first post." />}
          />
        </Card>

        <Card>
          <section aria-labelledby="categories-heading">
            <CardHeader
              id="categories-heading"
              title="Categories"
              description="Add categories here or from the post editor. A category in use can't be deleted."
            />
            <CategoryManager categories={categories} />
          </section>
        </Card>
      </div>
    </AdminPage>
  );
}
