import type { LinePlace, WordPlace } from '@/features/code-index/types';
import { lineOfRow, rangeIn } from '@/features/diff-viewer/textRanges';

/** A name in the code on the page: where it is on screen, and where it is in the diff. */
export interface PointedWord {
  range: Range;
  word: WordPlace;
}

const IMPORT_BEFORE = /(?:\bfrom|\bimport|\b(?:import|require)\()\s*$/;
/** A path in quotes, or a name. */
const WORDS = /(["'])((?:(?!\1).)+)\1|[A-Za-z_$][\w$]*/g;

interface PointedCode {
  element: HTMLElement;
  place: LinePlace;
  /** The column its text starts at. */
  from: number;
}

/** The code an event is on: a row of the diff, or a stretch of a line quoted somewhere else. */
function codeUnder(event: Event, pathOf: (host: Element) => string | undefined): PointedCode | null {
  // Rows are in the shadow roots of the diff library. The path of the event goes inside them.
  const target = event.composedPath()[0];
  if (!(target instanceof Element)) return null;
  const quoted = target.closest<HTMLElement>('code[data-path]');
  if (quoted) {
    const { path, side, line, from } = quoted.dataset;
    return {
      element: quoted,
      place: { path: path!, side: side as LinePlace['side'], line: Number(line) },
      from: Number(from),
    };
  }
  const row = target.closest<HTMLElement>('[data-line]');
  const root = row?.getRootNode();
  const path = root instanceof ShadowRoot ? pathOf(root.host) : undefined;
  return row && path !== undefined ? { element: row, place: { path, ...lineOfRow(row) }, from: 0 } : null;
}

/** The name or the import path that the pointer is on, when it is on code. */
export function wordAtPoint(event: MouseEvent, pathOf: (host: Element) => string | undefined): PointedWord | null {
  const code = codeUnder(event, pathOf);
  if (!code) return null;
  const { element, place, from } = code;
  const { clientX: x, clientY: y } = event;
  const text = element.textContent;

  function wordAt(name: string, start: number, module?: boolean): PointedWord | null {
    const range = rangeIn(element, start, name.length);
    const under = Array.from(range.getClientRects()).some(
      box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
    );
    return under ? { range, word: { ...place, column: from + start, name, module } } : null;
  }

  for (const { 0: found, 2: quoted, index } of text.matchAll(WORDS)) {
    if (quoted === undefined) {
      const word = wordAt(found, index);
      if (word) return word;
    } else if (IMPORT_BEFORE.test(text.slice(0, index))) {
      const word = wordAt(quoted, index + 1, true);
      if (word) return word;
    }
  }
  return null;
}
