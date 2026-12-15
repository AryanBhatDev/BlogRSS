const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const thisYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const otherYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/**
 * How long ago, in the river's short form: "now", "5m", "3h", "2d", then
 * the date ("Dec 1", or "Mar 9, 2025" in another year).
 */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const elapsed = now.getTime() - then.getTime();
  if (elapsed < MINUTE) return "now";
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h`;
  if (elapsed < 7 * DAY) return `${Math.floor(elapsed / DAY)}d`;
  return (then.getFullYear() === now.getFullYear() ? thisYear : otherYear).format(then);
}

const full = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeStyle: "short" });

/** The full date and time, for a tooltip or title. */
export function fullDateTime(iso: string): string {
  return full.format(new Date(iso));
}
