/**
 * Turns whatever someone types into the deliverability checker ("https://
 * www.Acme.com/about", "jane@acme.com", "bücher.de") into a bare domain to
 * look up in DNS, or says why it can't. Shared by the form (instant
 * feedback) and the API route (the real check). Client-safe.
 *
 * - Strips a scheme, path, query, fragment, port, an email's local part,
 *   a trailing dot and a leading "www.".
 * - Converts international names to punycode (via the URL parser, which
 *   both browsers and Node have).
 * - Needs at least one dot; at most 253 characters, 63 per label; letters,
 *   digits and hyphens only, no hyphen at either end of a label.
 * - Refuses IP addresses, localhost and the private or special-use
 *   suffixes .local, .internal and .arpa.
 */

/**
 * The checker page's query parameter (?domain=acme.com): it fills the field
 * and runs the check on load. The homepage form submits under this name.
 */
export const DOMAIN_QUERY_PARAM = "domain";

export const MAX_DOMAIN_LENGTH = 253;
export const MAX_LABEL_LENGTH = 63;
const MAX_RAW_INPUT = 2048;

const BLOCKED_SUFFIXES = [".local", ".internal", ".arpa", ".localhost"];

export type DomainInputResult = { ok: true; domain: string } | { ok: false; message: string };

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

const MESSAGES = {
  empty: "Enter a domain, such as yourcompany.com",
  invalid: "That doesn't look like a domain. Try something like yourcompany.com",
  ip: "Enter a domain name, not an IP address",
  noDot: "Enter the full domain, such as yourcompany.com",
  tooLong: "That domain is too long",
  private: "Enter a public domain, such as yourcompany.com",
} as const;

export function normalizeDomainInput(raw: unknown): DomainInputResult {
  if (typeof raw !== "string") return { ok: false, message: MESSAGES.empty };
  let value = raw.trim();
  if (!value) return { ok: false, message: MESSAGES.empty };
  if (value.length > MAX_RAW_INPUT) return { ok: false, message: MESSAGES.tooLong };

  value = value.replace(/^mailto:/i, "");
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  value = value.split(/[/?#\s]/)[0] ?? "";
  // An email address: keep the part after the last "@".
  if (value.includes("@")) value = value.slice(value.lastIndexOf("@") + 1);

  if (value.startsWith("[") || (value.match(/:/g) ?? []).length > 1) return { ok: false, message: MESSAGES.ip };
  value = value.replace(/:\d*$/, "");
  if (value.includes(":")) return { ok: false, message: MESSAGES.invalid };

  value = value.toLowerCase().replace(/\.+$/, "");
  if (!value) return { ok: false, message: MESSAGES.empty };
  if (IPV4.test(value)) return { ok: false, message: MESSAGES.ip };

  let host: string;
  try {
    host = new URL(`http://${value}`).hostname;
  } catch {
    return { ok: false, message: MESSAGES.invalid };
  }
  // The URL parser also rewrites forms like "0x7f.1" or "2130706433" into IPv4.
  if (IPV4.test(host)) return { ok: false, message: MESSAGES.ip };
  host = host.replace(/\.+$/, "").replace(/^www\./, "");

  if (host === "localhost" || BLOCKED_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return { ok: false, message: MESSAGES.private };
  }
  if (!host.includes(".")) return { ok: false, message: MESSAGES.noDot };
  if (host.length > MAX_DOMAIN_LENGTH) return { ok: false, message: MESSAGES.tooLong };

  const labels = host.split(".");
  for (const label of labels) {
    if (label.length === 0 || label.length > MAX_LABEL_LENGTH || !LABEL.test(label)) {
      return { ok: false, message: label.length > MAX_LABEL_LENGTH ? MESSAGES.tooLong : MESSAGES.invalid };
    }
  }
  const tld = labels.at(-1) ?? "";
  if (tld.length < 2 || /^\d+$/.test(tld)) return { ok: false, message: MESSAGES.invalid };

  return { ok: true, domain: host };
}
