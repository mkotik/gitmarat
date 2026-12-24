import { create } from 'zustand';
import type { PullRequestRef } from '@/github/types';
import type { ReviewLineComment } from './pullRequestWrites';

/** A comment on lines that waits to be sent with the rest of a review. */
export interface PendingComment extends ReviewLineComment {
  key: string;
}

interface PendingReviews {
  /** By pull request, in the order they were written. */
  comments: Readonly<Record<string, readonly PendingComment[]>>;
}

const STORAGE_KEY = 'gitmarat:pending-reviews';
const NONE: readonly PendingComment[] = [];

function savedReviews(): PendingReviews['comments'] {
  try {
    return (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}) as PendingReviews['comments'];
  } catch {
    // Storage is off or was tampered with: start with none.
    return {};
  }
}

/**
 * Comments of reviews not sent yet. They are kept in this browser: GitHub hears of a review when
 * it is submitted.
 */
const usePendingReviews = create<PendingReviews>(() => ({ comments: savedReviews() }));

function keyOf({ owner, repo, number }: PullRequestRef): string {
  return `${owner}/${repo}#${number}`;
}

export function usePendingComments(pullRequestRef: PullRequestRef): readonly PendingComment[] {
  return usePendingReviews(({ comments }) => comments[keyOf(pullRequestRef)]) ?? NONE;
}

export function setPendingComments(
  pullRequestRef: PullRequestRef,
  change: (comments: readonly PendingComment[]) => readonly PendingComment[],
): void {
  const { comments: all } = usePendingReviews.getState();
  const key = keyOf(pullRequestRef);
  const { [key]: before = NONE, ...others } = all;
  const after = change(before);
  const comments = after.length > 0 ? { ...others, [key]: after } : others;
  usePendingReviews.setState({ comments });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(comments));
  } catch {
    // Kept for this visit only.
  }
}
