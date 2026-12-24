import type { FileDiffMetadata } from '@pierre/diffs';
import type { ReviewThread } from '@/features/comments/reviewThreads';
import type { PendingComment } from '@/features/review/pendingReviewStore';
import type { CommentedLines } from '@/github/mutations';
import { lineName, type LineName } from '../lineName';

/** Everything that hangs under one line. */
export interface CommentGroup {
  threads: ReviewThread[];
  pending: PendingComment[];
  /** The box open for a new comment here. Its lines are null when it is about the whole file. */
  composing: { lines: CommentedLines | null } | null;
}

/**
 * The comments on a file by the line they hang under (see `lineName`). Those on the file as a
 * whole are under the empty name. Outdated threads are left to the conversation.
 */
export function groupComments(
  threads: ReviewThread[] = [],
  pending: PendingComment[] = [],
  composing: readonly (CommentedLines | null)[] = [],
): Map<LineName, CommentGroup> {
  const groups = new Map<LineName, CommentGroup>();
  function groupAt(name: LineName): CommentGroup {
    let group = groups.get(name);
    if (!group) groups.set(name, (group = { threads: [], pending: [], composing: null }));
    return group;
  }
  for (const thread of threads) {
    if (thread.outdated) continue;
    const { line, side } = thread.comments[0];
    groupAt(lineName(line === null ? null : { line, side })).threads.push(thread);
  }
  for (const comment of pending) groupAt(lineName(comment)).pending.push(comment);
  for (const lines of composing) groupAt(lineName(lines)).composing = { lines };
  return groups;
}

/** Whether the diff of a file shows a line. GitHub also takes comments on lines it does not show. */
export function showsLine({ hunks }: FileDiffMetadata, name: LineName): boolean {
  const line = Number(name.slice(1));
  return hunks.some(({ additionStart, additionCount, deletionStart, deletionCount }) =>
    name.startsWith('L')
      ? line >= deletionStart && line < deletionStart + deletionCount
      : line >= additionStart && line < additionStart + additionCount,
  );
}
