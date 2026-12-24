import { ChevronDownIcon } from '@primer/octicons-react';
import { useEffect, useRef, useState } from 'react';
import { showToast } from '@/components/toast/toastStore';
import { CommentComposer } from '@/features/comments/CommentComposer';
import { submitReview, type ReviewEvent } from '@/github/mutations';
import type { PullRequest, PullRequestRef } from '@/github/types';
import { useViewer } from '@/github/useViewer';
import { setPendingComments, usePendingComments } from './pendingReviewStore';
import './ReviewChangesButton.css';

interface Verdict {
  event: ReviewEvent;
  label: string;
  explanation: string;
}

const verdicts: Verdict[] = [
  { event: 'COMMENT', label: 'Comment', explanation: 'Give feedback without a verdict.' },
  { event: 'APPROVE', label: 'Approve', explanation: 'Say these changes are ready to merge.' },
  { event: 'REQUEST_CHANGES', label: 'Request changes', explanation: 'Say what must change before merging.' },
];

interface ReviewChangesButtonProps {
  pullRequestRef: PullRequestRef;
  pullRequest: PullRequest;
}

/** Submits a review: a verdict, a summary, and the line comments that were waiting for it. */
export function ReviewChangesButton({ pullRequestRef, pullRequest }: ReviewChangesButtonProps) {
  const pending = usePendingComments(pullRequestRef);
  const viewer = useViewer();
  const [open, setOpen] = useState(false);
  const [event, setEvent] = useState<ReviewEvent>('COMMENT');
  const root = useRef<HTMLDivElement>(null);
  const own = viewer?.login === pullRequest.user.login;

  useEffect(() => {
    if (!open) return;
    const closeOutside = (click: PointerEvent) => {
      if (!root.current!.contains(click.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  async function submit(text: string): Promise<void> {
    if (event === 'REQUEST_CHANGES' && text.trim() === '') throw new Error('Say what should change.');
    if (event === 'COMMENT' && text.trim() === '' && pending.length === 0)
      throw new Error('Write something, or comment on a line first.');
    const comments = pending.map(({ key: _, ...comment }) => comment);
    await submitReview(pullRequestRef, pullRequest.head.sha, event, text, comments);
    setPendingComments(pullRequestRef, () => []);
    setOpen(false);
    showToast({ text: 'Review submitted' });
  }

  return (
    <div
      ref={root}
      className="review-changes"
      onKeyDown={key => {
        if (key.key === 'Escape') setOpen(false);
      }}
    >
      <button className="button primary" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {pending.length > 0 ? 'Finish review' : 'Review changes'}
        {pending.length > 0 && <span className="counter">{pending.length}</span>}
        <ChevronDownIcon />
      </button>
      {open && (
        <section className="review-changes-panel" aria-label="Submit a review">
          <fieldset>
            <legend>
              {pending.length > 0
                ? `Submit your review with ${pending.length} pending ${pending.length === 1 ? 'comment' : 'comments'}`
                : 'Submit your review'}
            </legend>
            {verdicts.map(verdict => (
              <label key={verdict.event}>
                <input
                  type="radio"
                  name="verdict"
                  checked={event === verdict.event}
                  // GitHub lets nobody pass a verdict on their own pull request.
                  disabled={own && verdict.event !== 'COMMENT'}
                  onChange={() => setEvent(verdict.event)}
                />
                <strong>{verdict.label}</strong>
                <span className="muted">{verdict.explanation}</span>
              </label>
            ))}
          </fieldset>
          <CommentComposer
            draftKey={`review ${pullRequestRef.owner}/${pullRequestRef.repo}#${pullRequestRef.number}`}
            label="Leave a comment"
            mayBeEmpty
            autoFocus
            actions={[{ label: 'Submit review', run: submit }]}
          />
        </section>
      )}
    </div>
  );
}
