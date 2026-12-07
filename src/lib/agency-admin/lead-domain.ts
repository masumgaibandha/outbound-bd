/**
 * The company domain a lead belongs to, used to spot duplicates (two
 * people from one company, or the same company imported twice). Taken from
 * the website when there is one, else from the email address — unless that
 * is a free mailbox, which says nothing about the company.
 *
 * Pure and dependency-free: the CRM, the CSV import and migration 0003 all
 * call it, so every stored `Inquiry.domain` is computed the same way.
 */
const FREE_MAILBOX_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "ymail.com",
  "hotmail.com",
  "hotmail.co.uk",
  "outlook.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "gmx.com",
  "gmx.de",
  "web.de",
  "mail.com",
  "zoho.com",
  "yandex.com",
  "yandex.ru",
  "qq.com",
  "163.com",
  "hey.com",
  "fastmail.com",
]);

export function isFreeMailboxDomain(domain: string): boolean {
  return FREE_MAILBOX_DOMAINS.has(domain.toLowerCase());
}

/** `"https://www.Acme.com/about"` -> `"acme.com"`; `undefined` for anything that isn't a dotted host name. */
export function domainFromWebsite(website: string | undefined | null): string | undefined {
  const trimmed = website?.trim();
  if (!trimmed) return undefined;
  let host: string;
  try {
    host = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).hostname;
  } catch {
    return undefined;
  }
  host = host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return host.includes(".") ? host : undefined;
}

/** `"Sam@Acme.com"` -> `"acme.com"`; `undefined` for a free mailbox or anything malformed. */
export function domainFromEmail(email: string | undefined | null): string | undefined {
  const at = email?.lastIndexOf("@") ?? -1;
  if (!email || at < 1) return undefined;
  const domain = email
    .slice(at + 1)
    .trim()
    .toLowerCase();
  if (!domain.includes(".") || isFreeMailboxDomain(domain)) return undefined;
  return domain;
}

export function leadDomain(website: string | undefined | null, email: string | undefined | null): string | undefined {
  return domainFromWebsite(website) ?? domainFromEmail(email);
}
