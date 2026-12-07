import Image from "next/image";
import Link from "next/link";

import founderPortrait from "../../../public/images/founder/founder-hero.png";
import { BlogPostCard, type BlogPostCardData } from "@/components/blog/blog-post-card";
import { ButtonLink } from "@/components/public/button";
import { Container } from "@/components/public/container";
import { DeliverabilityCheckerCard } from "@/components/public/deliverability-checker-card";
import { ArrowLeftIcon } from "@/components/public/icons";
import { STRATEGY_CALL_HREF, STRATEGY_CALL_LABEL, STRATEGY_CALL_LINK_PROPS } from "@/components/public/site-config";
import { BLOG_AUTHOR_NAME, formatPostDate, readingTimeLabel } from "@/lib/blog/format";

export interface BlogArticleData {
  title: string;
  summary: string;
  publishedAt: Date;
  coverImageUrl?: string;
  coverImageAlt?: string;
  categoryName?: string;
  readingMinutes: number;
  /** Already rendered and sanitized by `renderMarkdown()`. */
  bodyHtml: string;
}

/**
 * The reading layout for one post — used by the public `/blog/[slug]` page
 * and the admin preview, so a preview looks exactly like the live article.
 */
export function BlogArticle({ post, related = [] }: { post: BlogArticleData; related?: BlogPostCardData[] }) {
  return (
    <>
      <article className="pt-10 pb-16 md:pt-14 md:pb-24">
        <Container className="max-w-[720px]" paddingClassName="px-5 sm:px-6">
          <Link
            href="/blog"
            className="text-ink-muted hover:text-action focus-visible:outline-action inline-flex items-center gap-2 rounded-sm text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ArrowLeftIcon width={16} height={16} aria-hidden="true" />
            All posts
          </Link>

          <header className="mt-8">
            {post.categoryName ? (
              <p className="text-ink-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
                <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
                {post.categoryName}
              </p>
            ) : null}
            <h1 className="font-heading text-ink mt-5 text-[2.125rem] leading-[1.1] tracking-[-0.02em] text-balance md:text-5xl">
              {post.title}
            </h1>
            <p className="text-ink-muted mt-5 text-lg leading-relaxed text-pretty">{post.summary}</p>
            <div className="border-hairline mt-8 flex items-center gap-3 border-y py-4">
              <Image
                src={founderPortrait}
                alt=""
                width={40}
                height={40}
                sizes="40px"
                className="size-10 rounded-full object-cover object-top"
              />
              <div className="text-sm leading-snug">
                <Link href="/about/founder" className="text-ink hover:text-action font-medium">
                  {BLOG_AUTHOR_NAME}
                </Link>
                <p className="text-ink-muted">
                  <time dateTime={post.publishedAt.toISOString()}>{formatPostDate(post.publishedAt)}</time>
                  <span aria-hidden="true"> · </span>
                  {readingTimeLabel(post.readingMinutes)}
                </p>
              </div>
            </div>
          </header>

          {post.coverImageUrl ? (
            <Image
              src={post.coverImageUrl}
              alt={post.coverImageAlt ?? ""}
              width={1440}
              height={810}
              unoptimized
              preload
              className="border-hairline mt-10 aspect-[16/9] w-full rounded-2xl border object-cover"
            />
          ) : null}

          <div className="blog-prose mt-10" dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />

          <DeliverabilityCheckerCard className="mt-14" />

          <aside
            aria-labelledby="blog-cta-heading"
            className="bg-ink dot-grid mt-6 rounded-2xl px-6 py-9 text-center sm:px-10"
          >
            <h2 id="blog-cta-heading" className="font-heading text-on-dark text-2xl text-balance md:text-3xl">
              Want this done for you?
            </h2>
            <p className="text-on-dark-muted mx-auto mt-3 max-w-md text-pretty">
              We build and run cold email and LinkedIn outreach that books qualified meetings. Talk it through on a
              30-minute call.
            </p>
            <ButtonLink
              href={STRATEGY_CALL_HREF}
              tone="onDark"
              size="lg"
              className="mt-7"
              {...STRATEGY_CALL_LINK_PROPS}
            >
              {STRATEGY_CALL_LABEL}
            </ButtonLink>
          </aside>
        </Container>
      </article>

      {related.length > 0 ? (
        <section aria-labelledby="related-posts-heading" className="bg-canvas-alt border-hairline border-t py-16 md:py-20">
          <Container>
            <h2 id="related-posts-heading" className="font-heading text-ink type-section">
              Related posts
            </h2>
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((relatedPost) => (
                <li key={relatedPost.slug}>
                  <BlogPostCard post={relatedPost} headingLevel="h3" />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}
    </>
  );
}
