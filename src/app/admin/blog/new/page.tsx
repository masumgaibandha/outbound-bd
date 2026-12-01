import type { Metadata } from "next";
import Link from "next/link";

import { PostEditor } from "@/components/admin/blog/post-editor";
import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";
import { listCategories } from "@/lib/blog/posts-repository";

export const metadata: Metadata = {
  title: "New post",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function NewBlogPostPage() {
  const categories = await listCategories();

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <Link href="/admin/blog" className="text-sm text-gray-600 hover:text-blue-600">
        &larr; All posts
      </Link>
      <h1 className="mt-2 text-xl font-semibold">New post</h1>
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
    </main>
  );
}
