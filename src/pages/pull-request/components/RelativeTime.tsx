import { dateAndTimeOf, timeAgo } from '@/lib/time';

interface RelativeTimeProps {
  /** A time as GitHub sends it: `2026-12-23T19:40:46Z`. */
  iso: string;
}

/** "3 hours ago", with the exact time on hover. */
export function RelativeTime({ iso }: RelativeTimeProps) {
  return (
    <time dateTime={iso} title={dateAndTimeOf(iso)}>
      {timeAgo(iso)}
    </time>
  );
}
