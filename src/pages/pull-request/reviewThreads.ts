import type { ReviewComment } from '@/github/types';

/** The comments made on one place of the diff: the first, and the replies to it. */
export interface ReviewThread {
  /** The id of the comment that started it. */
  id: number;
  path: string;
  /** The hunk the thread is on, down to its line. */
  diffHunk: string;
  /** True once the line is no longer in the diff. */
  outdated: boolean;
  /** The first is the one that started it, and says which lines it is on. */
  comments: ReviewComment[];
}

/** Groups the comments on the diff into threads, in the order they were started. */
export function buildThreads(reviewComments: ReviewComment[]): ReviewThread[] {
  const threads = new Map<number, ReviewThread>();
  for (const comment of reviewComments) {
    const replyTo = comment.in_reply_to_id === undefined ? undefined : threads.get(comment.in_reply_to_id);
    if (replyTo) {
      replyTo.comments.push(comment);
      continue;
    }
    threads.set(comment.id, {
      id: comment.id,
      path: comment.path,
      diffHunk: comment.diff_hunk,
      // A comment on a whole file has no line to lose.
      outdated: comment.position === null && comment.subject_type !== 'file',
      comments: [comment],
    });
  }
  return [...threads.values()];
}
