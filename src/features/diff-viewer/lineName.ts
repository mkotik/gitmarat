import type { LinePlace } from '@/features/code-index/types';
import type { CommentedLines } from '@/github/mutations';
import type { DiffSide } from '@/github/types';

/** What GitHub calls the two sides that the diff library calls `deletions` and `additions`. */
export const gitHubSides = { deletions: 'LEFT', additions: 'RIGHT' } as const satisfies Record<
  LinePlace['side'],
  DiffSide
>;

/** The name of a line, or the empty name for a file as a whole. */
export type LineName = string;

/**
 * Names the line a comment hangs under, as GitHub does in its URLs: `R12`, or `L12` in the old
 * file. The file as a whole has the empty name.
 */
export function lineName(lines: Pick<CommentedLines, 'side' | 'line'> | null): LineName {
  return lines ? `${lines.side === 'LEFT' ? 'L' : 'R'}${lines.line}` : '';
}
