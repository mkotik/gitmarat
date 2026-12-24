import { CheckIcon, CommentIcon, DotFillIcon, FileDiffIcon, type Icon } from '@primer/octicons-react';
import type { PullRequest, TimelineEvent } from '@/github/types';
import { Avatar } from '../../components/Avatar';
import { UserName } from '../../components/UserName';
import { reviewersOf, type ReviewerStanding } from './reviewersOf';

interface Standing {
  icon: Icon;
  meaning: string;
}

const standings: Record<ReviewerStanding, Standing> = {
  requested: { icon: DotFillIcon, meaning: 'Awaiting review' },
  approved: { icon: CheckIcon, meaning: 'Approved these changes' },
  changes_requested: { icon: FileDiffIcon, meaning: 'Requested changes' },
  commented: { icon: CommentIcon, meaning: 'Left review comments' },
};

interface ReviewersProps {
  pullRequest: PullRequest;
  events: TimelineEvent[];
}

/** Each reviewer, with a mark at the right for where their review stands. */
export function Reviewers({ pullRequest, events }: ReviewersProps) {
  const reviewers = reviewersOf(pullRequest, events);
  if (reviewers.length === 0) return 'No reviews';
  return reviewers.map(({ user, standing }) => {
    const { icon: StandingIcon, meaning } = standings[standing];
    return (
      <div key={user.login} className="sidebar-person">
        <Avatar user={user} size={20} />
        <UserName user={user} />
        <span className="sidebar-standing" data-standing={standing} title={meaning}>
          <StandingIcon aria-label={meaning} />
        </span>
      </div>
    );
  });
}
