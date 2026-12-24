import { useEffect, type RefObject } from 'react';
import type { Diff } from '@/diff/openDiff';
import { pinnedFile } from './code/goTo';
import { lineOf, READING_TOP } from './code/rows';
import { filesViewOf } from './filesViewStore';

/**
 * Keeps the file and the line being read up to date as the page scrolls, for the tree and the
 * functions pane to follow. `files` holds one element for each file, in order.
 */
export function useReadingPosition(diff: Diff | undefined, files: RefObject<HTMLElement | null>, open: boolean): void {
  useEffect(() => {
    if (!diff || !open || !files.current) return;
    const view = filesViewOf(diff);
    const sections = files.current.children;
    let frame = 0;
    let retries = 0;

    function update(): void {
      frame = 0;
      const y = readingLine();
      // The first file that ends below that line, found by halving: only a few are measured.
      let low = 0;
      let high = sections.length - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (sections[middle].getBoundingClientRect().bottom > y) high = middle;
        else low = middle + 1;
      }
      const { currentFile, currentLine } = view.getState();
      const file = pinnedFile(diff!) ?? low;
      const place = elementAt(sections[file], y);
      // A chunk of rows that has just come near the screen is empty until the browser has drawn it.
      if (place?.matches('.rows-chunk') && retries++ < 5) schedule();
      else retries = 0;
      const line = place && lineAt(place);
      if (file !== currentFile || line !== currentLine) view.setState({ currentFile: file, currentLine: line });
    }
    function schedule(): void {
      frame ||= requestAnimationFrame(update);
    }

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [diff, files, open]);
}

/**
 * How far down the window the reader is reading. Under the file headers, except for the last
 * screenful of the page: there it slides down to the bottom, so the last files get their turn.
 */
function readingLine(): number {
  const furthest = document.documentElement.scrollHeight - innerHeight;
  const left = furthest - window.scrollY;
  const share = furthest > 0 ? Math.max(0, 1 - left / Math.min(innerHeight, furthest)) : 0;
  return READING_TOP + share * (innerHeight - READING_TOP - 80);
}

/** What of a file is at a height in the window, or null when the file is not there. */
function elementAt(section: Element, y: number): Element | null {
  const box = section.getBoundingClientRect();
  const found = document.elementFromPoint(box.left + box.width / 2, y);
  return found && section.contains(found) ? found : null;
}

/** The line of code an element is in or belongs to, or null when there is none. */
function lineAt(found: Element): number | null {
  // Under a hunk header the line after it, and at a comment the line it is on.
  const row =
    found.closest('.line') ??
    found.closest('.hunk')?.nextElementSibling ??
    found.closest('.line-slot')?.previousElementSibling;
  return row?.matches('.line') ? lineOf(row) : null;
}
