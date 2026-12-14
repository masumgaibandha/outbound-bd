import { z } from "zod";

import { landingLeadEmailField } from "@/lib/agency-inquiry-schema";
import { normalizeDomainInput } from "@/lib/tools/domain-input";

/**
 * The "Want a second pair of eyes on your setup?" popup on the
 * deliverability checker page: an email and a domain, nothing else. Shared
 * by the popup (instant feedback) and `/api/tools/checker-review`.
 * Client-safe. The domain goes through the same `normalizeDomainInput()`
 * as the checker itself, so "https://www.Acme.com/about" becomes "acme.com".
 */
export const checkerReviewSchema = z.object({
  email: landingLeadEmailField,
  domain: z.string().transform((raw, ctx) => {
    const result = normalizeDomainInput(raw);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", message: result.message });
      return z.NEVER;
    }
    return result.domain;
  }),
});

export type CheckerReviewInput = z.infer<typeof checkerReviewSchema>;

/** localStorage key: set once the visitor submits or closes the popup, so it never shows again. */
export const CHECKER_POPUP_STORAGE_KEY = "obd:checker-popup:v1";
