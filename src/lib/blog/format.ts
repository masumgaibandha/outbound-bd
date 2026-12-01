const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "December 1, 2026", in the agency's own time zone (same as `/admin`). */
export function formatPostDate(date: Date): string {
  return dateFormat.format(date);
}

export function readingTimeLabel(minutes: number): string {
  return `${minutes} min read`;
}

export const BLOG_AUTHOR_NAME = "Abdullah Al Masum";
export const BLOG_TITLE = "Blog";
export const BLOG_DESCRIPTION =
  "Practical notes on cold email, LinkedIn outreach and B2B lead generation from Abdullah Al Masum, founder of Outbound BD.";
