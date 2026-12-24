import type { DiffSide } from '@/github/types';

/*
 * The rows of the diff are markup that React knows nothing about. What reads, measures and marks
 * them works on the elements, found through here. A row is named after its line's place in the
 * whole diff: `L` and a number.
 */

export function rowOf(line: number): HTMLElement | null {
  return document.getElementById(`L${line}`);
}

export function lineOf(row: Element): number {
  return Number(row.id.slice(1));
}

/** The index in the diff of the file an element is in. */
export function fileOf(element: Element): number {
  return Number(element.closest<HTMLElement>('.file-diff')!.dataset.file);
}

/** The number GitHub knows a row by. A deleted line goes by its number in the old file. */
export function numberOf(row: HTMLElement): { side: DiffSide; line: number } {
  return row.classList.contains('delete')
    ? { side: 'LEFT', line: Number(row.dataset.old) }
    : { side: 'RIGHT', line: Number(row.dataset.new) };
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

/** How far down the window the reading starts: under the tabs and the header of a file. */
export const READING_TOP = 104;
