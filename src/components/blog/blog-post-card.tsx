import Image from "next/image";
import Link from "next/link";

import { formatPostDate, readingTimeLabel } from "@/lib/blog/format";

export interface BlogPostCardData {
  slug: string;
  title: string;
  summary: string;
  publishedAt: Date;
  coverImageUrl?: string;
  coverImageAlt?: string;
  categoryName?: string;
  readingMinutes: number;
}

/** One post in a grid: cover, category, title, summary, date and reading time. The whole card is one link. */
export function BlogPostCard({ post, headingLevel = "h2" }: { post: BlogPostCardData; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <article className="border-hairline bg-surface card-interactive group relative flex h-full flex-col overflow-hidden rounded-2xl border">
      <div className="bg-canvas-alt relative aspect-[16/9] w-full overflow-hidden">
        {post.coverImageUrl ? (
          <Image
            src={post.coverImageUrl}
            alt={post.coverImageAlt ?? ""}
            fill
            unoptimized
            sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div aria-hidden="true" className="hero-wash h-full w-full" />
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        {post.categoryName ? (
          <p className="text-action text-xs font-semibold tracking-[0.14em] uppercase">{post.categoryName}</p>
        ) : null}
        <Heading className="font-heading text-ink mt-3 text-xl leading-snug text-balance">
          <Link
            href={`/blog/${post.slug}`}
            className="focus-visible:outline-action rounded-sm after:absolute after:inset-0 group-hover:text-action focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            {post.title}
          </Link>
        </Heading>
        <p className="text-ink-muted mt-3 flex-1 text-[0.95rem] leading-relaxed">{post.summary}</p>
        <p className="text-ink-muted mt-5 text-sm">
          <time dateTime={post.publishedAt.toISOString()}>{formatPostDate(post.publishedAt)}</time>
          <span aria-hidden="true"> · </span>
          {readingTimeLabel(post.readingMinutes)}
        </p>
      </div>
    </article>
  );
}
