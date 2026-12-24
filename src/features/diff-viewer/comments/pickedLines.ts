import type { FileDiffMetadata, SelectedLineRange } from '@pierre/diffs';
import type { CommentedLines } from '@/github/mutations';
import { gitHubSides } from '../lineName';

/**
 * The lines dragged over, as GitHub wants to hear of them. GitHub takes no comment that runs
 * across a gap in the diff, so the start is brought into the hunk that the end is in.
 */
export function pickedLines({ hunks }: FileDiffMetadata, range: SelectedLineRange): CommentedLines {
  const { side = 'additions', endSide = side } = range;
  const picked = [
    { side, line: range.start },
    { side: endSide, line: range.end },
  ];
  // Deleted lines stand above the added ones that replace them.
  if (side === endSide ? range.start > range.end : side === 'additions') picked.reverse();
  const [start, end] = picked;
  const hunk = hunks.find(({ additionStart, additionCount, deletionStart, deletionCount }) =>
    end.side === 'deletions'
      ? end.line >= deletionStart && end.line < deletionStart + deletionCount
      : end.line >= additionStart && end.line < additionStart + additionCount,
  );
  const first = start.side === 'deletions' ? hunk?.deletionStart : hunk?.additionStart;
  const startLine = Math.max(start.line, first ?? start.line);
  const last = { side: gitHubSides[end.side], line: end.line };
  if (start.side === end.side && startLine === end.line) return last;
  return { ...last, start_side: gitHubSides[start.side], start_line: startLine };
}

/** The code of the new file on some lines, for a suggestion to start from. */
export function newCodeOf(
  { hunks, additionLines }: FileDiffMetadata,
  { line, start_line: start = line }: CommentedLines,
): string {
  const hunk = hunks.find(each => line >= each.additionStart && line < each.additionStart + each.additionCount);
  if (!hunk) return '';
  const offset = hunk.additionLineIndex - hunk.additionStart;
  return additionLines
    .slice(start + offset, line + offset + 1)
    .join('')
    .replace(/\r?\n$/, '');
}
