/** Display formats for `/admin`, always in Asia/Dhaka time. Client-safe. */

const DATE_TIME = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
const DATE_ONLY = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
const SHORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "Asia/Dhaka" });

/** "Dec 7, 2026, 3:40 PM" */
export function formatDhakaDateTime(value: Date | string): string {
  return DATE_TIME.format(new Date(value));
}

/** "Dec 7, 2026" */
export function formatDhakaDateOnly(value: Date | string): string {
  return DATE_ONLY.format(new Date(value));
}

/** "Dec 7" */
export function formatDhakaShortDate(value: Date | string): string {
  return SHORT_DATE.format(new Date(value));
}
