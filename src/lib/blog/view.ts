import type { BlogArticleData } from "@/components/blog/blog-article";
import type { BlogPostCardData } from "@/components/blog/blog-post-card";
import { readingMinutes, renderMarkdown } from "@/lib/blog/markdown";
import type { BlogPostRecord } from "@/lib/blog/posts-repository";

/** Repository records to the props the blog components take. */

export function toCardData(post: BlogPostRecord, categoryNames: Map<string, string>): BlogPostCardData {
  return {
    slug: post.slug,
    title: post.title,
    summary: post.summary,
    publishedAt: post.publishedAt,
    coverImageUrl: post.coverImageUrl,
    coverImageAlt: post.coverImageAlt,
    categoryName: categoryNames.get(post.categorySlug),
    readingMinutes: readingMinutes(post.body),
  };
}

export function toArticleData(post: BlogPostRecord, categoryNames: Map<string, string>): BlogArticleData {
  return {
    title: post.title,
    summary: post.summary,
    publishedAt: post.publishedAt,
    coverImageUrl: post.coverImageUrl,
    coverImageAlt: post.coverImageAlt,
    categoryName: categoryNames.get(post.categorySlug),
    readingMinutes: readingMinutes(post.body),
    bodyHtml: renderMarkdown(post.body),
  };
}
