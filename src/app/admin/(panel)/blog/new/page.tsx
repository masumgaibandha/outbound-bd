import type { Metadata } from "next";
import { PostEditor } from "@/components/admin/blog/post-editor";
import { AdminPage, PageHeader } from "@/components/admin/ui/page";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { listCategories } from "@/lib/blog/posts-repository";
import { requireAdminPage } from "@/lib/agency-admin/page-guard";

export const metadata: Metadata = {
  title: "New post",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function NewBlogPostPage() {
  await requireAdminPage();
  const categories = await listCategories();

  return (
    <AdminPage width="wide">
      <PageHeader title="New post" back={{ href: "/admin/blog", label: "All posts" }} />
      <PostEditor
        postId={null}
        categories={categories}
        initialValues={{
          title: "",
          slug: "",
          summary: "",
          categorySlug: "",
          status: "DRAFT",
          publishedOn: utcInstantToDhakaDateOnly(new Date()),
          coverImageUrl: "",
          coverImageAlt: "",
          body: "",
          metaTitle: "",
          ogImageUrl: "",
        }}
      />
    </AdminPage>
  );
}
