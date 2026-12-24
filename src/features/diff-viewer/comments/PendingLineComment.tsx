import { useState } from 'react';
import { CommentComposer } from '@/features/comments/CommentComposer';
import { setPendingComments, type PendingComment } from '@/features/review/pendingReviewStore';
import { usePullRequestRef } from '@/github/PullRequestContext';

interface PendingLineCommentProps {
  comment: PendingComment;
}

/** A comment that waits in this browser for its review to be submitted. */
export function PendingLineComment({ comment }: PendingLineCommentProps) {
  const pullRequestRef = usePullRequestRef();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <CommentComposer
        draftKey={`edit pending ${comment.key}`}
        label="Edit the comment"
        initialText={comment.body}
        autoFocus
        actions={[
          {
            label: 'Update comment',
            run: async body => {
              setPendingComments(pullRequestRef, comments =>
                comments.map(each => (each.key === comment.key ? { ...each, body } : each)),
              );
              setEditing(false);
            },
          },
        ]}
        onCancel={() => setEditing(false)}
      />
    );
  }
  return (
    <article className="pending-comment">
      <header>
        <span className="label">Pending</span>
        <span className="muted">Sent when you finish your review</span>
        <button className="button" type="button" onClick={() => setEditing(true)}>
          Edit
        </button>
        <button
          className="button"
          type="button"
          onClick={() =>
            setPendingComments(pullRequestRef, comments => comments.filter(each => each.key !== comment.key))
          }
        >
          Discard
        </button>
      </header>
      <p>{comment.body}</p>
    </article>
  );
}
