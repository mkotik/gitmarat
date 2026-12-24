import type { Icon } from '@primer/octicons-react';
import type { ReactNode } from 'react';

/** The colour of a row's round badge. Most rows have none: grey. */
export type TimelineTone = 'success' | 'danger' | 'done';

interface TimelineRowProps {
  icon: Icon;
  tone?: TimelineTone;
  /** The sentence beside the badge. */
  children: ReactNode;
}

/** One line of the timeline that is not a comment: a round badge on the line, and a sentence. */
export function TimelineRow({ icon: RowIcon, tone, children }: TimelineRowProps) {
  return (
    <div className="timeline-row">
      <span className="timeline-badge" data-tone={tone}>
        <RowIcon />
      </span>
      <div className="timeline-row-sentence">{children}</div>
    </div>
  );
}
