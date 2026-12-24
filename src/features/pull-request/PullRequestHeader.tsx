import type { PullRequest, PullRequestRef } from '@/github/types';
import { MergeSentence } from './MergeSentence';
import { StateBadge } from './StateBadge';
import './PullRequestHeader.css';

interface PullRequestHeaderProps {
  pullRequestRef: PullRequestRef;
  /** Undefined while it loads. The header then shows what the URL alone says. */
  pullRequest: PullRequest | undefined;
}

/** The title, the number, the state, and who wants to merge what into where. */
export function PullRequestHeader({ pullRequestRef, pullRequest }: PullRequestHeaderProps) {
  const { owner, repo, number } = pullRequestRef;
  return (
    <header className="pr-header">
      <h1 className="pr-title">
        {pullRequest ? pullRequest.title : `${owner}/${repo}`} <span className="pr-number">#{number}</span>
      </h1>
      {pullRequest && (
        <div className="pr-summary">
          <StateBadge pullRequest={pullRequest} />
          <MergeSentence pullRequest={pullRequest} />
        </div>
      )}
    </header>
  );
}
