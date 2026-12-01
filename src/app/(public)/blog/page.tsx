import type { Metadata } from "next";
import Link from "next/link";

import { BlogPostCard } from "@/components/blog/blog-post-card";
import { ButtonLink } from "@/components/public/button";
import { Container } from "@/components/public/container";
import { Section } from "@/components/public/section";
import { STRATEGY_CALL_HREF, STRATEGY_CALL_LABEL, STRATEGY_CALL_LINK_PROPS } from "@/components/public/site-config";
import { BLOG_DESCRIPTION } from "@/lib/blog/format";
import { getCategoryNameMap, listPublicCategories, listPublishedPosts } from "@/lib/blog/posts-repository";
import { parseCategoryParam } from "@/lib/blog/validation";
import { toCardData } from "@/lib/blog/view";

export const metadata: Metadata = {
  title: "Blog",
  description: BLOG_DESCRIPTION,
  alternates: {
    canonical: "/blog",
    types: { "application/rss+xml": [{ url: "/blog/rss.xml", title: "Outbound BD Blog" }] },
  },
  openGraph: { title: "Blog | Outbound BD", description: BLOG_DESCRIPTION, url: "/blog" },
};

interface BlogIndexPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function BlogIndexPage({ searchParams }: BlogIndexPageProps) {
  const activeCategory = parseCategoryParam((await searchParams).category);
  const [posts, categories, categoryNames] = await Promise.all([
    listPublishedPosts({ categorySlug: activeCategory }),
    listPublicCategories(),
    getCategoryNameMap(),
  ]);

  const filters = [{ slug: undefined, name: "All" }, ...categories];

  return (
    <>
      <section className="hero-wash border-hairline relative border-b">
        <Container className="max-w-3xl pt-16 pb-12 text-center sm:pt-20 sm:pb-16">
          <p className="text-ink-muted flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
            <span aria-hidden="true" className="bg-action h-px w-8 shrink-0" />
            Blog
          </p>
          <h1 className="font-heading text-ink type-section-lg mt-5 text-balance">Notes on outbound that works</h1>
          <p className="text-ink-muted mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-pretty">
            Cold email, LinkedIn outreach and B2B lead generation: what I test, what works, and what I&apos;d skip.
          </p>
        </Container>
      </section>

      <Section tone="canvas" labelledBy="blog-posts-heading" paddingClassName="pt-10 pb-20 md:pt-12 md:pb-28">
        <h2 id="blog-posts-heading" className="sr-only">
          {activeCategory ? `Posts in ${categoryNames.get(activeCategory) ?? activeCategory}` : "All posts"}
        </h2>

        {categories.length > 0 ? (
          <nav aria-label="Filter by category" className="-mx-1 flex flex-wrap gap-2">
            {filters.map((filter) => {
              const active = filter.slug === activeCategory;
              return (
                <Link
                  key={filter.slug ?? "all"}
                  href={filter.slug ? `/blog?category=${filter.slug}` : "/blog"}
                  aria-current={active ? "page" : undefined}
                  className={`focus-visible:outline-action rounded-full border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                    active
                      ? "border-ink bg-ink text-on-dark"
                      : "border-hairline text-ink-muted hover:border-action hover:text-action bg-surface"
                  }`}
                >
                  {filter.name}
                </Link>
              );
            })}
          </nav>
        ) : null}

        {posts.length === 0 && !activeCategory ? (
          <div className="border-hairline bg-surface mx-auto max-w-xl rounded-2xl border px-6 py-12 text-center sm:px-10">
            <p className="font-heading text-ink text-2xl text-balance md:text-3xl">First articles are coming soon.</p>
            <p className="text-ink-muted mx-auto mt-3 max-w-md text-pretty">
              In the meantime, talk through your outbound on a 30-minute call.
            </p>
            <ButtonLink href={STRATEGY_CALL_HREF} tone="action" size="lg" className="mt-7" {...STRATEGY_CALL_LINK_PROPS}>
              {STRATEGY_CALL_LABEL}
            </ButtonLink>
          </div>
        ) : posts.length === 0 ? (
          <p className="text-ink-muted mt-10 text-center text-lg">No posts in this category yet.</p>
        ) : (
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <li key={post.id}>
                <BlogPostCard post={toCardData(post, categoryNames)} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
