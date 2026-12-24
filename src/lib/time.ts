const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const monthAndDay = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const monthDayAndYear = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' });
const dateAndTime = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
const timeOfDay = new Intl.DateTimeFormat('en', { timeStyle: 'short' });

/** "3 hours ago" for the last month and "on Dec 23" before that, the way GitHub writes times. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const then = new Date(iso);
  const seconds = Math.round((now - then.getTime()) / 1000);
  if (seconds < MINUTE) return 'now';
  if (seconds < HOUR) return relative.format(-Math.floor(seconds / MINUTE), 'minute');
  if (seconds < DAY) return relative.format(-Math.floor(seconds / HOUR), 'hour');
  if (seconds < 30 * DAY) return relative.format(-Math.floor(seconds / DAY), 'day');
  const sameYear = then.getFullYear() === new Date(now).getFullYear();
  return `on ${(sameYear ? monthAndDay : monthDayAndYear).format(then)}`;
}

/** "Dec 23, 2026, 7:40 PM". */
export function dateAndTimeOf(iso: string): string {
  return dateAndTime.format(new Date(iso));
}

/** "Dec 23, 2026", in the reader's own time zone. */
export function dayOf(iso: string): string {
  return monthDayAndYear.format(new Date(iso));
}

/** "7:40 PM". */
export function timeOfDayAt(time: number): string {
  return timeOfDay.format(time);
}
