import { isTimelineReview, type PullRequest, type TimelineEvent, type User } from '@/github/types';

/** Where a reviewer stands: asked and not yet answered, or what their review said. */
export type ReviewerStanding = 'requested' | 'approved' | 'changes_requested' | 'commented';

export interface Reviewer {
  user: User;
  standing: ReviewerStanding;
}

/**
 * Who is reviewing: everyone asked to, and everyone else who has. An approval or a request for
 * changes stands until the next one, whatever plain comments come after it. Being asked again
 * puts a reviewer back to waiting.
 */
export function reviewersOf(pullRequest: PullRequest, events: TimelineEvent[]): Reviewer[] {
  const reviewers = new Map<string, Reviewer>();
  for (const event of events) {
    if (!isTimelineReview(event) || event.user.login === pullRequest.user.login) continue;
    const { user, state } = event;
    if (state === 'approved' || state === 'changes_requested') reviewers.set(user.login, { user, standing: state });
    else if (state !== 'pending' && !reviewers.has(user.login))
      reviewers.set(user.login, { user, standing: 'commented' });
  }
  for (const user of pullRequest.requested_reviewers) reviewers.set(user.login, { user, standing: 'requested' });
  return [...reviewers.values()];
}
