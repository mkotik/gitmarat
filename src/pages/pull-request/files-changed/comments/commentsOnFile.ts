import type { PendingComment } from '../../pendingReviewStore';
import type { CommentedLines } from '../../pullRequestWrites';
import type { ReviewThread } from '../../reviewThreads';
import { lineName } from '../filesViewStore';

/** Everything that hangs under one line. */
export interface CommentGroup {
  threads: ReviewThread[];
  pending: PendingComment[];
  /** The box open for a new comment here. Its lines are null when it is about the whole file. */
  composing: { lines: CommentedLines | null } | null;
}

/**
 * The comments on a file by the line they hang under (`R12`, see `lineName`). Those on the file as
 * a whole are under the empty name. Outdated threads are left to the conversation.
 */
export function commentsOnFile(
  threads: ReviewThread[] = [],
  pending: PendingComment[] = [],
  composing: readonly (CommentedLines | null)[],
): Map<string, CommentGroup> {
  const groups = new Map<string, CommentGroup>();
  function groupAt(name: string): CommentGroup {
    let group = groups.get(name);
    if (!group) groups.set(name, (group = { threads: [], pending: [], composing: null }));
    return group;
  }
  for (const thread of threads) {
    if (thread.outdated) continue;
    const { line, side } = thread.comments[0];
    groupAt(line === null ? '' : lineName({ line, side })).threads.push(thread);
  }
  for (const comment of pending) groupAt(lineName(comment)).pending.push(comment);
  for (const lines of composing) groupAt(lines ? lineName(lines) : '').composing = { lines };
  return groups;
}
