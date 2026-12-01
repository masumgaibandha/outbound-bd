import { BLOG_AUTHOR_NAME, BLOG_DESCRIPTION } from "@/lib/blog/format";
import { getCategoryNameMap, listPublishedPosts } from "@/lib/blog/posts-repository";
import { publicEnv } from "@/lib/public-env";

/** RSS 2.0 feed of the 50 newest public posts. Dynamic (route handlers are by default), with a short CDN cache. */

const FEED_SIZE = 50;

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(): Promise<Response> {
  const baseUrl = publicEnv.NEXT_PUBLIC_APP_URL;
  const [posts, categoryNames] = await Promise.all([
    listPublishedPosts({ limit: FEED_SIZE }),
    getCategoryNameMap(),
  ]);

  const items = posts
    .map((post) => {
      const url = `${baseUrl}/blog/${post.slug}`;
      const category = categoryNames.get(post.categorySlug);
      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <description>${escapeXml(post.summary)}</description>`,
        `      <pubDate>${post.publishedAt.toUTCString()}</pubDate>`,
        `      <dc:creator>${escapeXml(BLOG_AUTHOR_NAME)}</dc:creator>`,
        category ? `      <category>${escapeXml(category)}</category>` : null,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Outbound BD Blog</title>
    <link>${escapeXml(`${baseUrl}/blog`)}</link>
    <description>${escapeXml(BLOG_DESCRIPTION)}</description>
    <language>en</language>
    <atom:link href="${escapeXml(`${baseUrl}/blog/rss.xml`)}" rel="self" type="application/rss+xml" />
${posts[0] ? `    <lastBuildDate>${posts[0].publishedAt.toUTCString()}</lastBuildDate>\n` : ""}${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
