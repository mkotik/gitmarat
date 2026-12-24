import type { Diff } from '@/diff/openDiff';
import type { DiffFileSummary } from '@/diff/types';
import { CommentComposer } from '../../components/comment/CommentComposer';
import { setPendingComments, usePendingComments } from '../../pendingReviewStore';
import { usePullRequestRef } from '../../pullRequestContext';
import { addLineComment, type CommentedLines } from '../../pullRequestWrites';
import { lineName, useFilesView } from '../filesViewStore';
import { codeOfLines } from './lineRange';

function describeLines({ line, start_line: start, side }: CommentedLines): string {
  const lines = start === undefined ? `line ${line}` : `lines ${start} to ${line}`;
  return side === 'LEFT' ? `${lines} of the old file` : lines;
}

interface NewLineCommentProps {
  diff: Diff;
  file: DiffFileSummary;
  /** Null for a comment on the file as a whole. */
  lines: CommentedLines | null;
  /** The commit the comment is made on: the latest of the pull request. */
  commit: string;
}

/** A box for a new comment on lines of the diff, sent on its own or kept for a review. */
export function NewLineComment({ diff, file, lines, commit }: NewLineCommentProps) {
  const pullRequestRef = usePullRequestRef();
  const reviewing = usePendingComments(pullRequestRef).length > 0;
  const stopComposing = useFilesView(diff, view => view.stopComposing);
  const { owner, repo, number } = pullRequestRef;

  async function send(body: string): Promise<void> {
    await addLineComment(pullRequestRef, commit, file.path, lines, body);
    stopComposing(file.index, lines);
  }

  async function keepForReview(body: string): Promise<void> {
    setPendingComments(pullRequestRef, comments => [
      ...comments,
      { ...lines!, path: file.path, body, key: crypto.randomUUID() },
    ]);
    stopComposing(file.index, lines);
  }

  const now = { label: lines ? 'Add single comment' : 'Comment', run: send };
  const later = { label: reviewing ? 'Add review comment' : 'Start a review', run: keepForReview };
  return (
    <div className="new-line-comment">
      <p>Commenting on {lines ? describeLines(lines) : 'the whole file'}</p>
      <CommentComposer
        draftKey={`line ${owner}/${repo}#${number} ${file.path}:${lines ? lineName(lines) : ''}`}
        label="Leave a comment"
        autoFocus
        // Only what is in the new file can be suggested away.
        suggestionFor={
          lines?.side === 'RIGHT' && lines.start_side !== 'LEFT' ? codeOfLines(file.anchor, lines) : undefined
        }
        // GitHub takes comments on a whole file one at a time, not with a review.
        actions={lines ? [now, later] : [now]}
        onCancel={() => stopComposing(file.index, lines)}
      />
    </div>
  );
}
