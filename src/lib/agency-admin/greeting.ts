import { dhakaHour } from "@/lib/agency-admin/timezone";

/**
 * Today's greeting and date line, both in Asia/Dhaka time whatever the
 * server's own zone: morning from 5:00 to 11:59, afternoon to 16:59,
 * evening otherwise.
 */
export function dhakaGreeting(now: Date = new Date()): string {
  const hour = dhakaHour(now);
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

/** e.g. "Wednesday, December 16, 2026". */
export function formatDhakaLongDate(now: Date = new Date()): string {
  return LONG_DATE.format(now);
}
