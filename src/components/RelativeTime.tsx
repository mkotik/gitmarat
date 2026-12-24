import '@github/relative-time-element';
import type { RelativeTimeElement } from '@github/relative-time-element';
import type {} from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'relative-time': DetailedHTMLProps<HTMLAttributes<RelativeTimeElement>, RelativeTimeElement> & {
        datetime: string;
      };
    }
  }
}

interface RelativeTimeProps {
  /** A time as GitHub sends it: `2026-12-23T19:40:46Z`. */
  iso: string;
}

/** "3 hours ago", with the exact time on hover. The element is GitHub's own, and keeps itself up to date. */
export function RelativeTime({ iso }: RelativeTimeProps) {
  return <relative-time datetime={iso} />;
}
