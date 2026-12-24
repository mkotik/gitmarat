import { useState } from 'react';
import type { ReactionCounts, User } from '@/github/types';
import { Avatar } from '../../components/Avatar';
import { CommentActions } from '../../components/comment/CommentActions';
import { CommentComposer } from '../../components/comment/CommentComposer';
import { quoteInto } from '../../components/comment/commentDraftsStore';
import { Reactions } from '../../components/comment/Reactions';
import { MarkdownBody } from '../../components/MarkdownBody';
import { RelativeTime } from '../../components/RelativeTime';
import { UserName } from '../../components/UserName';
import { usePullRequestRef } from '../../pullRequestContext';
import { edit, type Written } from '../../pullRequestWrites';
import { conversationDraftKey } from '../conversationDraftKey';

/** GitHub's word for how a commenter stands to the repository, as it is shown. Others get no label. */
const associations: Record<string, string> = {
  OWNER: 'Owner',
  MEMBER: 'Member',
  COLLABORATOR: 'Collaborator',
  CONTRIBUTOR: 'Contributor',
  FIRST_TIME_CONTRIBUTOR: 'First-time contributor',
};

interface CommentBoxProps {
  written: Written;
  user: User;
  /** When it was written, as GitHub sends it. */
  time: string;
  /** `MEMBER`, `CONTRIBUTOR`, `NONE` and so on. */
  association: string;
  /** Whether the pull request's author wrote it. */
  byAuthor: boolean;
  /** Where it is on GitHub. */
  url: string;
  /** The comment in markdown, as it was written. */
  body: string | null | undefined;
  /** The comment as rendered markdown. Empty for a description nobody wrote. */
  html: string | null | undefined;
  reactions?: ReactionCounts;
}

/** A boxed comment: who and when across the top, what they wrote under it. */
export function CommentBox({
  written,
  user,
  time,
  association,
  byAuthor,
  url,
  body,
  html,
  reactions,
}: CommentBoxProps) {
  const pullRequestRef = usePullRequestRef();
  const [editing, setEditing] = useState(false);
  return (
    <article className="comment-box">
      <header className="comment-box-header">
        <Avatar user={user} size={24} />
        <span>
          <UserName user={user} /> commented <RelativeTime iso={time} />
        </span>
        <CommentActions
          written={written}
          user={user}
          url={url}
          onQuote={body ? () => quoteInto(conversationDraftKey(pullRequestRef), body) : undefined}
          onEdit={() => setEditing(true)}
        />
        <span className="comment-box-labels">
          {associations[association] && <span className="label">{associations[association]}</span>}
          {byAuthor && <span className="label">Author</span>}
        </span>
      </header>
      {editing ? (
        <CommentComposer
          draftKey={`edit ${written.kind} ${written.id}`}
          label="Edit the comment"
          initialText={body ?? ''}
          mayBeEmpty={written.kind === 'description'}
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
      ) : html ? (
        <MarkdownBody html={html} />
      ) : (
        <p className="comment-box-empty">No description provided.</p>
      )}
      {/* GitHub sends no reactions with a review or a description. */}
      {written.kind === 'comment' && <Reactions written={written} counts={reactions} />}
    </article>
  );
}
