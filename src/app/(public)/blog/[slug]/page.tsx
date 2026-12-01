import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BlogArticle } from "@/components/blog/blog-article";
import { getCategoryNameMap, getPublishedPostBySlug, listRelatedPosts } from "@/lib/blog/posts-repository";
import { buildArticleJsonLd, buildPostMetadata, serializeJsonLd } from "@/lib/blog/seo";
import { SLUG_PATTERN } from "@/lib/blog/slug";
import { toArticleData, toCardData } from "@/lib/blog/view";

/*
 * Rendered on first request and cached (ISR), never at build time, so a
 * build never needs the database. Saving or deleting a post revalidates its
 * path right away; the 5-minute window only matters for a scheduled post
 * whose publish date arrives with no save, and for related-post lists.
 */
export const revalidate = 300;

export function generateStaticParams(): { slug: string }[] {
  return [];
}

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

async function loadPost(slug: string) {
  if (!SLUG_PATTERN.test(slug)) return null;
  return getPublishedPostBySlug(slug);
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const post = await loadPost((await params).slug);
  return post ? buildPostMetadata(post) : { title: "Post not found", robots: { index: false } };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const post = await loadPost((await params).slug);
  if (!post) notFound();

  const [categoryNames, related] = await Promise.all([getCategoryNameMap(), listRelatedPosts(post)]);
  const categoryName = categoryNames.get(post.categorySlug);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildArticleJsonLd(post, categoryName)) }}
      />
      <BlogArticle
        post={toArticleData(post, categoryNames)}
        related={related.map((relatedPost) => toCardData(relatedPost, categoryNames))}
      />
    </>
  );
}
