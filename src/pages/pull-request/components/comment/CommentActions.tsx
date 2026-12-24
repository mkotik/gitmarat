import { PencilIcon, QuoteIcon, TrashIcon } from '@primer/octicons-react';
import { showToast } from '@/shared/toastStore';
import type { User } from '@/github/types';
import { usePullRequestRef } from '../../pullRequestContext';
import { remove, type Written } from '../../pullRequestWrites';
import { useViewer } from '../../useViewer';
import { CopyButton } from '../CopyButton';

interface CommentActionsProps {
  written: Written;
  user: User;
  /** Where the comment is on GitHub. */
  url: string;
  /** Left out where there is no text to quote. */
  onQuote?: () => void;
  onEdit: () => void;
}

/** What can be done with a comment: copy its link, quote it, and change or delete it when it is one's own. */
export function CommentActions({ written, user, url, onQuote, onEdit }: CommentActionsProps) {
  const pullRequestRef = usePullRequestRef();
  const viewer = useViewer();
  const own = viewer?.login === user.login;

  async function removeComment(): Promise<void> {
    if (!window.confirm('Delete this comment? This cannot be undone.')) return;
    try {
      await remove(pullRequestRef, written);
    } catch (error) {
      showToast({ text: `Could not delete the comment. ${(error as Error).message}` });
    }
  }

  return (
    <span className="comment-actions">
      <CopyButton text={url} label="Copy link" />
      {viewer && onQuote && (
        <button className="button icon" type="button" title="Quote reply" aria-label="Quote reply" onClick={onQuote}>
          <QuoteIcon />
        </button>
      )}
      {own && (
        <button className="button icon" type="button" title="Edit" aria-label="Edit" onClick={onEdit}>
          <PencilIcon />
        </button>
      )}
      {own && (written.kind === 'comment' || written.kind === 'line-comment') && (
        <button
          className="button icon"
          type="button"
          title="Delete"
          aria-label="Delete"
          onClick={() => void removeComment()}
        >
          <TrashIcon />
        </button>
      )}
    </span>
  );
}
