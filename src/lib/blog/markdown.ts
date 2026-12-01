import type { Element, ElementContent, Root, RootContent } from "hast";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

/**
 * Markdown to safe HTML, used by the public article page, the admin preview
 * page, and the editor's live preview (client-safe: pure JS, no DOM).
 *
 * Safety comes from two layers, in this order:
 * 1. `remark-rehype` runs without `allowDangerousHtml`, so any raw HTML
 *    typed into the Markdown is dropped, never passed through.
 * 2. `rehype-sanitize` (GitHub's schema) then strips anything else unsafe,
 *    e.g. `javascript:` link or image URLs.
 * Only after sanitizing do the trusted plugins add heading ids, the `#`
 * anchor links, and image/link attributes, so their output is never
 * clobbered or stripped.
 */

function walk(node: Root | Element, visit: (element: Element) => void) {
  for (const child of node.children as (RootContent | ElementContent)[]) {
    if (child.type === "element") {
      visit(child);
      walk(child, visit);
    }
  }
}

/** The article title is the page's only `<h1>`, so a `#` heading in the body becomes `<h2>`. Images lazy-load; external links open safely in a new tab. */
function rehypeArticleTweaks() {
  return (tree: Root) => {
    walk(tree, (element) => {
      if (element.tagName === "h1") element.tagName = "h2";
      if (element.tagName === "img") {
        element.properties.loading = "lazy";
        element.properties.decoding = "async";
      }
      if (element.tagName === "a") {
        const href = String(element.properties.href ?? "");
        if (/^https?:\/\//i.test(href)) {
          element.properties.target = "_blank";
          element.properties.rel = ["noopener", "noreferrer"];
        }
      }
    });
  };
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeSanitize, defaultSchema)
  .use(rehypeArticleTweaks)
  .use(rehypeSlug)
  .use(rehypeAutolinkHeadings, {
    behavior: "append",
    test: ["h2", "h3", "h4"],
    properties: { className: ["heading-anchor"], ariaHidden: "true", tabIndex: -1 },
    content: { type: "text", value: "#" },
  })
  .use(rehypeStringify);

export function renderMarkdown(markdown: string): string {
  return String(processor.processSync(markdown));
}

const WORDS_PER_MINUTE = 225;

/** Whole minutes to read the body, at least 1. Image and link URLs aren't counted as words. */
export function readingMinutes(markdown: string): number {
  const words = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|-]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}
