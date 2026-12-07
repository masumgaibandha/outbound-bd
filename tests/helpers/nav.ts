import { FOOTER_GROUPS, NAV_ITEMS, type NavLink } from "@/components/public/site-config";

/** Every header destination as `{ href, label }`, dropdown links and "All ..." links included. */
export function headerNavLinks(): Pick<NavLink, "href" | "label">[] {
  return NAV_ITEMS.flatMap((item) =>
    item.type === "link" ? [item] : [...item.items, ...(item.allLink ? [item.allLink] : [])],
  ).map(({ href, label }) => ({ href, label }));
}

/** Every footer column link as `{ href, label }`. */
export function footerNavLinks(): Pick<NavLink, "href" | "label">[] {
  return FOOTER_GROUPS.flatMap((group) => group.links).map(({ href, label }) => ({ href, label }));
}
