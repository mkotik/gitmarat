import type { Diff } from '@/diff/openDiff';
import { filesViewOf, lineName } from '../filesViewStore';
import { numberOf, READING_TOP, rowOf } from './rows';

function nextFrame(): Promise<number> {
  return new Promise(requestAnimationFrame);
}

/** Long enough for the worker to write the rows of a very large file. */
const LONGEST_WAIT = 10_000;

/** The row of a line, once it is in the page. The file is opened and drawn for it when it must be. */
export async function drawnRow(diff: Diff, file: number, line: number): Promise<HTMLElement | null> {
  diff.prioritize(file);
  filesViewOf(diff).getState().draw(file);
  const until = performance.now() + LONGEST_WAIT;
  let row = rowOf(line);
  while (!row?.checkVisibility() && performance.now() < until) {
    await nextFrame();
    row = rowOf(line);
  }
  return row;
}

/** Where a row goes in the window. `nearest` leaves it alone when it can be seen already. */
type Landing = 'nearest' | 'center' | 'top';

/** Scrolls a row into view: to the middle of the window, or to the top under the header of its file. */
export async function bringIntoView(row: HTMLElement, landing: Landing): Promise<void> {
  const box = row.getBoundingClientRect();
  // Not under the find bar either, which hangs from the header of the file.
  if (landing === 'nearest' && box.top > READING_TOP + 50 && box.bottom < innerHeight - 40) return;
  await scrollUntilThere(row, landing === 'top' ? 'start' : 'center');
}

/** Frames in a row that an element must stay where it is to count as there, and the most to wait for that. */
const STILL_FRAMES = 6;
const MOST_FRAMES = 40;

/**
 * Rows on the way that were never drawn turn out taller or shorter than was guessed, which moves
 * the element after the scroll, some of them a few frames late. So it is put right until it
 * stays, or until the reader scrolls.
 */
async function scrollUntilThere(element: Element, block: 'start' | 'center'): Promise<void> {
  element.scrollIntoView({ block });
  let { top } = element.getBoundingClientRect();
  let { scrollY } = window;
  for (let frame = 0, still = 0; frame < MOST_FRAMES && still < STILL_FRAMES; frame++) {
    await nextFrame();
    if (Math.abs(window.scrollY - scrollY) > 2) return;
    if (Math.abs(element.getBoundingClientRect().top - top) < 2) {
      still++;
      continue;
    }
    still = 0;
    element.scrollIntoView({ block });
    ({ top } = element.getBoundingClientRect());
    ({ scrollY } = window);
  }
}

/** Puts a place in the URL, as GitHub writes it. The browser's Back button returns from there. */
export function noteInUrl(diff: Diff, file: number, row?: HTMLElement): void {
  window.location.hash = `${diff.files[file].anchor}${row ? lineName(numberOf(row)) : ''}`;
}

/** Goes to a line and flashes it. */
export async function goToLine(diff: Diff, file: number, line: number, landing: Landing = 'center'): Promise<void> {
  const row = await drawnRow(diff, file, line);
  if (!row) return;
  pin = null;
  noteInUrl(diff, file, row);
  row.classList.remove('landed');
  // Reading the layout in between starts the animation over when the row was landed on before.
  void row.offsetWidth;
  row.classList.add('landed');
  await bringIntoView(row, landing);
}

/** Goes to the top of a file, opened. */
export function goToFile(diff: Diff, file: number): void {
  filesViewOf(diff).getState().draw(file);
  noteInUrl(diff, file);
  filesViewOf(diff).setState({ currentFile: file, currentLine: null });
  const picked: typeof pin = { diff, file, scrollY: null };
  pin = picked;
  void scrollUntilThere(document.getElementById(diff.files[file].anchor)!, 'start').then(() => {
    picked.scrollY = window.scrollY;
  });
}

/** The file the reader picked, for as long as it counts as the one being read. */
let pin: {
  diff: Diff;
  file: number;
  /** Null while the page is still on its way there. */
  scrollY: number | null;
} | null = null;

/** Scrolling this far from where a pick landed is reading on. */
const PIN_REACH = 40;

/**
 * The file that counts as the one being read because the reader picked it, or null. A file near
 * the end of the page cannot reach the top of the window, so going by the scroll position would
 * mark another. The pick holds until the page is scrolled away from there.
 *
 * It goes by distance and not by listening for the wheel: WebKit styles the whole page anew when
 * such a listener comes or goes, which took 100ms from every switch of tabs.
 */
export function pinnedFile(diff: Diff): number | null {
  if (pin?.scrollY != null && Math.abs(window.scrollY - pin.scrollY) > PIN_REACH) pin = null;
  return pin?.diff === diff ? pin.file : null;
}
