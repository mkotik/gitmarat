import { useQuery } from '@tanstack/react-query';
import type { Diff } from '@/diff/openDiff';
import type { DiffFileSummary } from '@/diff/types';
import { ThreadComments } from '../../components/comment/ThreadComments';
import { pullRequestQuery } from '../../pullRequestQueries';
import { usePullRequestRef } from '../../pullRequestContext';
import type { CommentGroup } from './commentsOnFile';
import { NewLineComment } from './NewLineComment';
import { PendingLineComment } from './PendingLineComment';
import './LineComments.css';

interface LineCommentsProps {
  diff: Diff;
  file: DiffFileSummary;
  group: CommentGroup;
}

/** What hangs under a line of the diff: the threads on it, comments not sent yet, and a box for a new one. */
export function LineComments({ diff, file, group }: LineCommentsProps) {
  const { data: pullRequest } = useQuery(pullRequestQuery(usePullRequestRef()));
  return (
    <div className="line-comments">
      {group.threads.map(thread => (
        <ThreadComments key={thread.id} thread={thread} />
      ))}
      {group.pending.map(comment => (
        <PendingLineComment key={comment.key} comment={comment} />
      ))}
      {group.composing && pullRequest && (
        <NewLineComment diff={diff} file={file} lines={group.composing.lines} commit={pullRequest.head.sha} />
      )}
    </div>
  );
}
