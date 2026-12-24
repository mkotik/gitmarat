import { CommentDiscussionIcon, FileDiffIcon, GitCommitIcon } from '@primer/octicons-react';
import { NavLink } from 'react-router';
import { DiffStat } from '@/components/DiffStat';
import { ReviewChangesButton } from '@/features/review/ReviewChangesButton';
import { pullRequestPath } from '@/github/pullRequestUrl';
import type { PullRequest, PullRequestRef } from '@/github/types';
import { ToTopButton } from './ToTopButton';
import './PullRequestTabs.css';

interface PullRequestTabsProps {
  pullRequestRef: PullRequestRef;
  /** Undefined while it loads. The tabs work without it, and get their counts when it arrives. */
  pullRequest: PullRequest | undefined;
}

/** Conversation, Commits and Files changed. Stays at the top of the window as the page scrolls. */
export function PullRequestTabs({ pullRequestRef, pullRequest }: PullRequestTabsProps) {
  return (
    <nav className="tab-nav" aria-label="Pull request">
      <div className="tab-nav-tabs">
        {/* `end`: this path is the start of the other two, and must not count as open on them. */}
        <NavLink className="tab" to={pullRequestPath(pullRequestRef, 'conversation')} end>
          <CommentDiscussionIcon />
          Conversation
          {pullRequest && <span className="counter">{pullRequest.comments + pullRequest.review_comments}</span>}
        </NavLink>
        <NavLink className="tab" to={pullRequestPath(pullRequestRef, 'commits')}>
          <GitCommitIcon />
          Commits
          {pullRequest && <span className="counter">{pullRequest.commits}</span>}
        </NavLink>
        <NavLink className="tab" to={pullRequestPath(pullRequestRef, 'files')}>
          <FileDiffIcon />
          Files changed
          {pullRequest && <span className="counter">{pullRequest.changed_files}</span>}
        </NavLink>
        <ToTopButton />
        {pullRequest && <DiffStat additions={pullRequest.additions} deletions={pullRequest.deletions} />}
        {pullRequest && <ReviewChangesButton pullRequestRef={pullRequestRef} pullRequest={pullRequest} />}
      </div>
    </nav>
  );
}
