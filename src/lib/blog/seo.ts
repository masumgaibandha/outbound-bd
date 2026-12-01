import type { Metadata } from "next";

import { BLOG_AUTHOR_NAME } from "@/lib/blog/format";
import type { BlogPostRecord } from "@/lib/blog/posts-repository";
import { publicEnv } from "@/lib/public-env";

/** Per-post `<head>`: own title, description, canonical, OG/Twitter image (OG override, else the cover). */
export function buildPostMetadata(post: BlogPostRecord): Metadata {
  const path = `/blog/${post.slug}`;
  const title = post.metaTitle ?? post.title;
  const image = post.ogImageUrl ?? post.coverImageUrl;
  const images = image ? [{ url: image, alt: post.coverImageAlt ?? post.title }] : undefined;
  // The root layout's title template appends "| Outbound BD", so drop it here
  // if the editor already typed it, or the tab shows the brand twice.
  const documentTitle = title.replace(/(\s*\|\s*Outbound BD\s*)+$/i, "").trim();
  const isBrandOnly = !documentTitle || /^outbound bd$/i.test(documentTitle);

  return {
    title: isBrandOnly ? { absolute: "Outbound BD" } : documentTitle,
    description: post.summary,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      siteName: "Outbound BD",
      url: path,
      title,
      description: post.summary,
      publishedTime: post.publishedAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: [BLOG_AUTHOR_NAME],
      ...(images ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: post.summary,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export function buildArticleJsonLd(post: BlogPostRecord, categoryName?: string) {
  const baseUrl = publicEnv.NEXT_PUBLIC_APP_URL;
  const url = `${baseUrl}/blog/${post.slug}`;
  const image = post.ogImageUrl ?? post.coverImageUrl;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.summary,
    ...(image ? { image: [image] } : {}),
    datePublished: post.publishedAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    ...(categoryName ? { articleSection: categoryName } : {}),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    author: { "@type": "Person", name: BLOG_AUTHOR_NAME, url: `${baseUrl}/about/founder` },
    publisher: { "@type": "Organization", name: "Outbound BD", url: baseUrl },
  };
}

/** JSON for a `<script type="application/ld+json">`, with `<` escaped so a title can't close the script tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
