import type { MetadataRoute } from "next";

import { CASE_STUDIES } from "@/components/public/case-studies-data";
import { listPublishedPosts } from "@/lib/blog/posts-repository";
import { SERVICES } from "@/components/public/services-data";
import { isRegistrationEnabled } from "@/lib/masterclass/env";
import { publicEnv } from "@/lib/public-env";

const STATIC_ROUTES: { path: string; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; priority: number }[] = [
  { path: "/", changeFrequency: "monthly", priority: 1 },
  { path: "/agencies", changeFrequency: "monthly", priority: 0.7 },
  { path: "/cold-email", changeFrequency: "monthly", priority: 0.7 },
  { path: "/about", changeFrequency: "yearly", priority: 0.6 },
  { path: "/about/founder", changeFrequency: "yearly", priority: 0.6 },
  { path: "/services", changeFrequency: "monthly", priority: 0.8 },
  { path: "/how-it-works", changeFrequency: "yearly", priority: 0.6 },
  { path: "/results", changeFrequency: "monthly", priority: 0.7 },
  { path: "/track-record", changeFrequency: "monthly", priority: 0.7 },
  { path: "/case-studies", changeFrequency: "monthly", priority: 0.7 },
  { path: "/pricing", changeFrequency: "monthly", priority: 0.8 },
  { path: "/testimonials", changeFrequency: "monthly", priority: 0.5 },
  { path: "/faq", changeFrequency: "yearly", priority: 0.5 },
  { path: "/contact", changeFrequency: "yearly", priority: 0.6 },
  { path: "/blog", changeFrequency: "weekly", priority: 0.7 },
  { path: "/tools", changeFrequency: "monthly", priority: 0.6 },
  { path: "/tools/email-deliverability-checker", changeFrequency: "monthly", priority: 0.7 },
  { path: "/tools-i-use", changeFrequency: "monthly", priority: 0.5 },
  { path: "/cold-email-inboxes", changeFrequency: "monthly", priority: 0.7 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.2 },
  { path: "/terms-of-service", changeFrequency: "yearly", priority: 0.2 },
];

/*
 * Rendered per request (not at build time) because it lists blog posts
 * from the database: a build never needs the database, and a newly
 * published post shows up without a redeploy.
 */
export const dynamic = "force-dynamic";

/** Only public posts (published, publish date reached). A database error drops just the blog entries, never the whole sitemap. */
async function blogEntries(baseUrl: string): Promise<MetadataRoute.Sitemap> {
  try {
    const posts = await listPublishedPosts();
    return posts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: "monthly",
      priority: 0.6,
    }));
  } catch (error) {
    console.error("[sitemap] Could not load blog posts", error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const baseUrl = publicEnv.NEXT_PUBLIC_APP_URL;

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const serviceEntries: MetadataRoute.Sitemap = SERVICES.map((service) => ({
    url: `${baseUrl}/services/${service.slug}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const caseStudyEntries: MetadataRoute.Sitemap = CASE_STUDIES.map((caseStudy) => ({
    url: `${baseUrl}${caseStudy.href}`,
    lastModified,
    changeFrequency: "yearly",
    priority: 0.7,
  }));

  /*
   * The masterclass sales page is deliberately excluded from the sitemap
   * (and, correspondingly, from indexing via that page's own `robots`
   * metadata) until registration is actually open to the public. Reusing
   * `MASTERCLASS_REGISTRATION_ENABLED` here — rather than a second,
   * undocumented flag — means flipping the one env var that opens
   * registration is also what makes the page publicly discoverable; there
   * is no separate manual step to remember before a real launch.
   */
  const masterclassEntries: MetadataRoute.Sitemap = isRegistrationEnabled()
    ? [
        {
          url: `${baseUrl}/masterclass/lead-generation-cold-email`,
          lastModified,
          changeFrequency: "weekly",
          priority: 0.8,
        },
      ]
    : [];

  return [
    ...staticEntries,
    ...serviceEntries,
    ...caseStudyEntries,
    ...masterclassEntries,
    ...(await blogEntries(baseUrl)),
  ];
}
