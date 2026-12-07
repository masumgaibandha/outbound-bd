import { z } from "zod";

import { landingLeadEmailField, landingLeadNameField } from "@/lib/agency-inquiry-schema";

/** "Get the full PDF report": shared by the form and `/api/tools/deliverability-report`. */
export const reportRequestSchema = z.object({
  resultId: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/, "This result has expired. Run the check again."),
  name: landingLeadNameField,
  email: landingLeadEmailField,
  /** Optional and separate: unticked by default, never required to get the report. */
  marketingConsent: z.boolean().default(false),
});

export type ReportRequestInput = z.infer<typeof reportRequestSchema>;

/** The Turnstile widget's action on the report form. The server checks it. */
export const REPORT_TURNSTILE_ACTION = "deliverability_report";
