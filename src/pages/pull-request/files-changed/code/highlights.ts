import type { FoundInCode } from '@/diff/questions';
import { rangeIn, rowOf } from './rows';
import './highlights.css';

// Marks in the code that are not elements: the CSS Custom Highlight API paints ranges, so the
// rows stay untouched.

/**
 * `code-link` underlines the name Cmd is held over, `code-match` marks what the find bar found,
 * and `code-found` the one match being looked at.
 */
type HighlightName = 'code-link' | 'code-match' | 'code-found';

export function setHighlight(name: HighlightName, ranges: Range[]): void {
  const highlight = new Highlight(...ranges);
  // The one match is marked as one of all matches too, and must win.
  highlight.priority = name === 'code-found' ? 1 : 0;
  CSS.highlights.set(name, highlight);
}

export function clearHighlight(name: HighlightName): void {
  CSS.highlights.delete(name);
}

/** The ranges of matches in the rows, leaving out those whose rows are not drawn. */
export function rangesOf(found: readonly FoundInCode[]): Range[] {
  return found.flatMap(({ line, column, length }) => {
    const row = rowOf(line);
    return row ? [rangeIn(row, column, length)] : [];
  });
}
