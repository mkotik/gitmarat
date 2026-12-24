import {
  GitMergeIcon,
  GitPullRequestClosedIcon,
  GitPullRequestDraftIcon,
  GitPullRequestIcon,
  type Icon,
} from '@primer/octicons-react';
import type { PullRequest } from '@/github/types';

type State = 'open' | 'draft' | 'merged' | 'closed';

interface Badge {
  label: string;
  icon: Icon;
}

const badges: Record<State, Badge> = {
  open: { label: 'Open', icon: GitPullRequestIcon },
  draft: { label: 'Draft', icon: GitPullRequestDraftIcon },
  merged: { label: 'Merged', icon: GitMergeIcon },
  closed: { label: 'Closed', icon: GitPullRequestClosedIcon },
};

interface StateBadgeProps {
  pullRequest: PullRequest;
}

/** The pill that says Open, Draft, Merged or Closed. */
export function StateBadge({ pullRequest }: StateBadgeProps) {
  const state: State = pullRequest.merged
    ? 'merged'
    : pullRequest.state === 'closed'
      ? 'closed'
      : pullRequest.draft
        ? 'draft'
        : 'open';
  const { label, icon: StateIcon } = badges[state];
  return (
    <span className="state-badge" data-state={state}>
      <StateIcon />
      {label}
    </span>
  );
}
