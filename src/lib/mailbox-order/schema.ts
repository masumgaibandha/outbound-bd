import { z } from "zod";

import {
  landingLeadEmailField,
  landingLeadNameField,
  landingLeadPrivacyConsentField,
  landingLeadWebsiteField,
} from "@/lib/agency-inquiry-schema";
import {
  DOMAIN_CHOICES,
  MAX_INBOXES_PER_PROVIDER,
  MAX_OWN_DOMAINS,
  LARGER_ORDER_MESSAGE,
  mailboxOrderRuleErrors,
  type MailboxOrderPrices,
} from "@/lib/mailbox-order/pricing";
import { normalizeDomainInput } from "@/lib/tools/domain-input";

/**
 * The /cold-email-inboxes order form. Shared by the form (instant
 * feedback, with the prices the page was built with) and
 * `/api/mailbox-order` (with the prices read from the database). The order
 * rules themselves live in `pricing.ts`; this adds them on top of the field
 * checks, so both sides apply exactly the same rules. Client-safe.
 */

export const MAX_SENDER_NAMES_LENGTH = 2000;
export const MAX_NOTES_LENGTH = 2000;
export const MAX_PREFERRED_DOMAINS_LENGTH = 1000;

const inboxCount = z
  .number("Enter a whole number")
  .int("Enter a whole number")
  .min(0, "Can't be negative")
  .max(MAX_INBOXES_PER_PROVIDER, LARGER_ORDER_MESSAGE);

const optionalText = (max: number, tooLong: string) => z.string().trim().max(max, tooLong).optional().default("");

/**
 * Their own domains, typed one per line (commas and spaces also split).
 * Each goes through the checker's `normalizeDomainInput()`, so
 * "https://www.Acme.com" becomes "acme.com". Duplicates are dropped.
 */
export function parseOwnDomains(raw: string): { domains: string[]; invalid: string[] } {
  const domains: string[] = [];
  const invalid: string[] = [];
  for (const entry of raw.split(/[\s,;]+/)) {
    if (!entry) continue;
    const result = normalizeDomainInput(entry);
    if (!result.ok) invalid.push(entry);
    else if (!domains.includes(result.domain)) domains.push(result.domain);
  }
  return { domains, invalid };
}

export function mailboxOrderSchema(prices: MailboxOrderPrices) {
  return z
    .object({
      googleInboxes: inboxCount,
      microsoftInboxes: inboxCount,
      domainChoice: z.enum(DOMAIN_CHOICES, { error: "Choose how you want your domains" }),
      domainCount: z.number("Enter a whole number").int("Enter a whole number").min(0).max(MAX_OWN_DOMAINS).default(0),
      ownDomains: z.string().max(20_000, "That list is too long").optional().default(""),
      preferredDomainNames: optionalText(MAX_PREFERRED_DOMAINS_LENGTH, "Keep it under 1,000 characters"),
      name: landingLeadNameField,
      email: landingLeadEmailField,
      company: z.string().trim().min(1, "Enter your company name").max(150, "Company name is too long"),
      website: landingLeadWebsiteField("Enter your website"),
      senderNames: optionalText(MAX_SENDER_NAMES_LENGTH, "Keep it under 2,000 characters"),
      notes: optionalText(MAX_NOTES_LENGTH, "Keep it under 2,000 characters"),
      privacyConsent: landingLeadPrivacyConsentField,
    })
    .transform((data, ctx) => {
      const own = data.domainChoice === "own" ? parseOwnDomains(data.ownDomains) : { domains: [], invalid: [] };
      if (own.invalid.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["ownDomains"],
          message: `These don't look like domains: ${own.invalid.slice(0, 5).join(", ")}`,
        });
        return z.NEVER;
      }
      const ruleErrors = mailboxOrderRuleErrors(
        {
          googleInboxes: data.googleInboxes,
          microsoftInboxes: data.microsoftInboxes,
          domainChoice: data.domainChoice,
          domainCount: data.domainCount,
          ownDomainCount: own.domains.length,
        },
        prices,
      );
      for (const [field, message] of Object.entries(ruleErrors)) {
        ctx.addIssue({ code: "custom", path: [field], message });
      }
      if (Object.keys(ruleErrors).length > 0) return z.NEVER;

      return {
        ...data,
        // Only the fields for the chosen domain option are kept.
        domainCount: data.domainChoice === "buy" ? data.domainCount : 0,
        preferredDomainNames: data.domainChoice === "buy" ? data.preferredDomainNames : "",
        ownDomains: own.domains,
      };
    });
}

export type MailboxOrderInput = z.output<ReturnType<typeof mailboxOrderSchema>>;
