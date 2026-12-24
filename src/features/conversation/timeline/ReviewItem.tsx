import { CheckIcon, EyeIcon, FileDiffIcon, type Icon } from '@primer/octicons-react';
import { Avatar } from '@/components/Avatar';
import { RelativeTime } from '@/components/RelativeTime';
import { UserName } from '@/components/UserName';
import type { ReviewThread as Thread } from '@/features/comments/reviewThreads';
import type { ReviewState, TimelineReview, User } from '@/github/types';
import { CommentBox } from './CommentBox';
import { ReviewThread } from './ReviewThread';
import { TimelineRow, type TimelineTone } from './TimelineRow';

interface Verdict {
  icon: Icon;
  tone?: TimelineTone;
  /** What follows the reviewer's name. */
  did: string;
}

const verdicts: Record<ReviewState, Verdict> = {
  approved: { icon: CheckIcon, tone: 'success', did: 'approved these changes' },
  changes_requested: { icon: FileDiffIcon, tone: 'danger', did: 'requested changes' },
  commented: { icon: EyeIcon, did: 'reviewed' },
  dismissed: { icon: EyeIcon, did: 'reviewed' },
  pending: { icon: EyeIcon, did: 'started a review' },
};

interface ReviewItemProps {
  review: TimelineReview;
  /** The threads this review started on lines of the diff. */
  threads: Thread[];
  /** The author of the pull request. */
  author: User;
}

/** A review: who approved, asked for changes or commented, what they wrote, and their threads. */
export function ReviewItem({ review, threads, author }: ReviewItemProps) {
  const verdict = verdicts[review.state];
  return (
    <section className="timeline-review">
      <TimelineRow icon={verdict.icon} tone={verdict.tone}>
        <Avatar user={review.user} size={20} /> <UserName user={review.user} /> {verdict.did}{' '}
        <RelativeTime iso={review.submitted_at} />
      </TimelineRow>
      <div className="timeline-review-content">
        {review.body_html && (
          <CommentBox
            written={{ kind: 'review', id: review.id }}
            user={review.user}
            time={review.submitted_at}
            association={review.author_association}
            byAuthor={review.user.login === author.login}
            url={review.html_url}
            body={review.body}
            html={review.body_html}
          />
        )}
        {threads.map(thread => (
          <ReviewThread key={thread.id} thread={thread} />
        ))}
      </div>
    </section>
  );
}
