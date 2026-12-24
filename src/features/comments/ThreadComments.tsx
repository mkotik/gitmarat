import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Avatar } from '@/components/Avatar';
import { MarkdownBody } from '@/components/MarkdownBody';
import { RelativeTime } from '@/components/RelativeTime';
import { showToast } from '@/components/toast/toastStore';
import { UserName } from '@/components/UserName';
import { describeError } from '@/github/describeError';
import { edit, reply, setResolved, type WrittenComment } from '@/github/mutations';
import { usePullRequestRef } from '@/github/PullRequestContext';
import { threadResolutionsQuery } from '@/github/queries';
import { useSignedIn } from '@/github/tokenStore';
import type { ReviewComment } from '@/github/types';
import { CommentActions } from './CommentActions';
import { CommentComposer } from './CommentComposer';
import { quoteInto } from './commentDraftsStore';
import { Reactions } from './Reactions';
import type { ReviewThread } from './reviewThreads';
import './ThreadComments.css';

interface ThreadCommentProps {
  comment: ReviewComment;
  onQuote: () => void;
}

function ThreadComment({ comment, onQuote }: ThreadCommentProps) {
  const pullRequestRef = usePullRequestRef();
  const [editing, setEditing] = useState(false);
  const written: WrittenComment = { kind: 'line-comment', id: comment.id };
  return (
    <article className="thread-comment">
      <header>
        <Avatar user={comment.user} size={24} />
        <span>
          <UserName user={comment.user} /> <RelativeTime iso={comment.created_at} />
        </span>
        <CommentActions
          written={written}
          user={comment.user}
          url={comment.html_url}
          onQuote={onQuote}
          onEdit={() => setEditing(true)}
        />
      </header>
      {editing ? (
        <CommentComposer
          draftKey={`edit line-comment ${comment.id}`}
          label="Edit the comment"
          initialText={comment.body}
          autoFocus
          actions={[
            {
              label: 'Update comment',
              run: async text => {
                await edit(pullRequestRef, written, text);
                setEditing(false);
              },
            },
          ]}
          onCancel={() => setEditing(false)}
        />
      ) : (
        comment.body_html && <MarkdownBody html={comment.body_html} />
      )}
      <Reactions written={written} counts={comment.reactions} />
    </article>
  );
}

interface ThreadCommentsProps {
  thread: ReviewThread;
}

/** What was said in a thread on the diff, with a way to reply and to resolve it. A resolved one is folded. */
export function ThreadComments({ thread }: ThreadCommentsProps) {
  const pullRequestRef = usePullRequestRef();
  const signedIn = useSignedIn();
  const { data: resolutions } = useQuery({ ...threadResolutionsQuery(pullRequestRef), enabled: signedIn });
  const [replying, setReplying] = useState(false);
  const [changing, setChanging] = useState(false);
  const resolution = resolutions?.[thread.id];
  const draftKey = `reply ${thread.id}`;

  async function changeResolved(resolved: boolean): Promise<void> {
    setChanging(true);
    try {
      await setResolved(pullRequestRef, thread.id, resolution!.nodeId, resolved);
    } catch (error) {
      showToast({ text: `Could not change the thread. ${describeError(error).message}` });
    }
    setChanging(false);
  }

  const comments = (
    <>
      {thread.comments.map(comment => (
        <ThreadComment
          key={comment.id}
          comment={comment}
          onQuote={() => {
            setReplying(true);
            quoteInto(draftKey, comment.body ?? '');
          }}
        />
      ))}
      <footer className="thread-footer">
        {replying ? (
          <CommentComposer
            draftKey={draftKey}
            label="Reply"
            autoFocus
            actions={[
              {
                label: 'Reply',
                run: async text => {
                  await reply(pullRequestRef, thread.id, text);
                  setReplying(false);
                },
              },
            ]}
            onCancel={() => setReplying(false)}
          />
        ) : (
          <button className="thread-reply" type="button" onClick={() => setReplying(true)}>
            Reply
          </button>
        )}
        {resolution?.viewerCanChange && !replying && (
          <button
            className="button"
            type="button"
            disabled={changing}
            onClick={() => void changeResolved(!resolution.resolved)}
          >
            {resolution.resolved ? 'Unresolve conversation' : 'Resolve conversation'}
          </button>
        )}
      </footer>
    </>
  );

  if (!resolution?.resolved) return <div className="thread-comments">{comments}</div>;
  return (
    <details className="thread-comments">
      <summary>
        Resolved conversation with <strong>{thread.comments[0].user.login}</strong>
      </summary>
      {comments}
    </details>
  );
}
