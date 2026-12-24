import type { PullRequest } from '@/github/types';
import { RelativeTime } from '../components/RelativeTime';
import { UserName } from '../components/UserName';

interface MergeSentenceProps {
  pullRequest: PullRequest;
}

/** "jmorganca wants to merge 28 commits into main from parser-rebuild", or "merged" once it is. */
export function MergeSentence({ pullRequest }: MergeSentenceProps) {
  const { base, head, commits, merged_at: mergedAt } = pullRequest;
  // A branch on a fork is named with its owner, as GitHub does.
  const headName = head.repo?.full_name === base.repo?.full_name ? head.ref : head.label;
  return (
    <p className="muted">
      <UserName user={mergedAt ? (pullRequest.merged_by ?? pullRequest.user) : pullRequest.user} />{' '}
      {mergedAt ? 'merged' : 'wants to merge'} {commits.toLocaleString('en-US')} {commits === 1 ? 'commit' : 'commits'}{' '}
      into <span className="branch-name">{base.ref}</span> from <span className="branch-name">{headName}</span>
      {mergedAt && (
        <>
          {' '}
          <RelativeTime iso={mergedAt} />
        </>
      )}
    </p>
  );
}
