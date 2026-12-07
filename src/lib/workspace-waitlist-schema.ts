import { z } from "zod";

import { landingLeadEmailField, landingLeadNameField } from "@/lib/agency-inquiry-schema";

/**
 * The sending workspace waitlist form: shown on the add-on instead of the
 * price when workspaces or the lead pool are full, or the add-on is paused.
 * Shared by the form and `/api/workspace-waitlist`.
 */
export const workspaceWaitlistSchema = z.object({
  name: landingLeadNameField,
  email: landingLeadEmailField,
  company: z.string().trim().min(1, "Enter your company name").max(150, "Company name is too long"),
});

export type WorkspaceWaitlistInput = z.infer<typeof workspaceWaitlistSchema>;
