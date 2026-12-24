import type { LinePlace } from '@/features/code-index/types';

/*
 * The rows of the diff belong to the library. It draws the ones on screen inside an open shadow
 * root, each with its number and its kind. What marks and reads the text in them goes through here.
 */

/** Where a row the library has drawn is in its file. */
export function lineOfRow(row: HTMLElement): Omit<LinePlace, 'path'> {
  const { line, lineType } = row.dataset;
  return { side: lineType === 'change-deletion' ? 'deletions' : 'additions', line: Number(line) };
}

/** `length` characters of an element's text from `start`, across the spans that colour it. */
export function rangeIn(element: Element, start: number, length: number): Range {
  const range = new Range();
  range.selectNodeContents(element);
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let offset = start;
  let started = false;
  while (walker.nextNode()) {
    const { data } = walker.currentNode as Text;
    if (!started && offset < data.length) {
      range.setStart(walker.currentNode, offset);
      offset += length;
      started = true;
    }
    if (started && offset <= data.length) {
      range.setEnd(walker.currentNode, offset);
      break;
    }
    offset -= data.length;
  }
  return range;
}
