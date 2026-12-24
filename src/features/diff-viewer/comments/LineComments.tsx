import { useQuery } from '@tanstack/react-query';
import { ThreadComments } from '@/features/comments/ThreadComments';
import { usePullRequestRef } from '@/github/PullRequestContext';
import { pullRequestQuery } from '@/github/queries';
import type { LineName } from '../lineName';
import type { Diff, DiffFile } from '../openDiff';
import { showsLine, type CommentGroup } from './groupComments';
import { NewLineComment } from './NewLineComment';
import { PendingLineComment } from './PendingLineComment';
import './LineComments.css';

interface LineCommentsProps {
  diff: Diff;
  file: DiffFile;
  name: LineName;
  group: CommentGroup;
}

/** What hangs under a line of the diff: the threads on it, comments not sent yet, and a box for a new one. */
export function LineComments({ diff, file, name, group }: LineCommentsProps) {
  const { data: pullRequest } = useQuery(pullRequestQuery(usePullRequestRef()));
  return (
    <div className="line-comments">
      {name && !showsLine(file.metadata, name) && (
        <p className="muted">On line {name.slice(1)}, which this diff does not show</p>
      )}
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
