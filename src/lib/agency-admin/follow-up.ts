import { utcInstantToDhakaDateOnly } from "@/lib/agency-admin/timezone";

/**
 * Where a follow-up date sits against today, by Asia/Dhaka calendar day.
 * Client-safe: the board computes it in the browser too.
 */
export type FollowUpState = "overdue" | "today" | "upcoming";

export function followUpState(at: Date | string, now: Date = new Date()): FollowUpState {
  const due = utcInstantToDhakaDateOnly(new Date(at));
  const today = utcInstantToDhakaDateOnly(now);
  if (due < today) return "overdue";
  if (due === today) return "today";
  return "upcoming";
}
