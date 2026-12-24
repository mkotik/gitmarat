import type { Match } from '@/features/code-index/types';
import type { DiffView } from './diffViewStore';
import { lineOfRow, rangeIn } from './textRanges';

/*
 * What a search found is marked with the CSS Custom Highlight API, which paints ranges and leaves
 * the library's rows untouched. `code-match` is every match and `code-found` the one looked at.
 * Their colours are in `viewerCss`, because the rows are in a shadow root.
 */

function rangesIn(rows: Iterable<HTMLElement>, matches: Match[]): Range[] {
  const byLine = Map.groupBy(matches, ({ side, line }) => `${side}${line}`);
  return Array.from(rows).flatMap(row => {
    const { side, line } = lineOfRow(row);
    return (byLine.get(`${side}${line}`) ?? []).map(({ column, length }) => rangeIn(row, column, length));
  });
}

/** Marks the matches in the rows that are drawn. To be called again whenever rows are. */
export function paintMatches({ viewer, marked }: Pick<DiffView, 'viewer' | 'marked'>): void {
  const item =
    marked &&
    viewer
      ?.getInstance()
      ?.getRenderedItems()
      .find(({ id }) => id === marked.path);
  const rows = item?.element.shadowRoot?.querySelectorAll<HTMLElement>('[data-line]');
  if (!marked || !rows) {
    CSS.highlights.delete('code-match');
    CSS.highlights.delete('code-found');
    return;
  }
  const found = new Highlight(...rangesIn(rows, marked.current));
  // The one looked at is among all the matches too, and must win.
  found.priority = 1;
  CSS.highlights.set('code-match', new Highlight(...rangesIn(rows, marked.matches)));
  CSS.highlights.set('code-found', found);
}
