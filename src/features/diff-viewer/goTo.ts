import type { CodeViewLineSelection, ScrollAnchor } from '@pierre/diffs';
import type { LinePlace } from '@/features/code-index/types';
import { diffViewOf } from './diffViewStore';
import { gitHubSides, lineName } from './lineName';
import type { Diff } from './openDiff';

/** What this app keeps with an entry of the browser's history: where the diff was scrolled to. */
export interface DiffHistoryState {
  diffScroll?: ScrollAnchor;
}

/** Set while the URL is changed from here, so that whoever listens for its changes leaves them be. */
let noting = false;

export function isNotingPlace(): boolean {
  return noting;
}

/**
 * Puts a place in the URL, as GitHub writes it, and remembers with the entry being left where the
 * diff was scrolled to. The browser's Back button returns there.
 */
export function notePlace(diff: Diff, path: string, line?: LinePlace): void {
  const { anchors, viewer } = diffViewOf(diff).getState();
  const anchor = anchors.get(path);
  if (!anchor) return;
  const state: DiffHistoryState = { ...window.history.state, diffScroll: viewer?.captureScrollAnchor() };
  window.history.replaceState(state, '');
  noting = true;
  window.location.hash = anchor + (line ? lineName({ side: gitHubSides[line.side], line: line.line }) : '');
  // The browser tells of the change in a task of its own.
  setTimeout(() => (noting = false));
}

/** Goes to the file, and the line if there is one, that the URL ends in. */
export function goToPlaceInUrl(diff: Diff): void {
  const [, anchor, side, line] = /^#(diff-[0-9a-f]{64})(?:([LR])(\d+))?/.exec(window.location.hash) ?? [];
  const view = diffViewOf(diff);
  const { anchors, viewer, setCollapsed } = view.getState();
  const path = [...anchors].find(([, each]) => each === anchor)?.[0];
  if (path === undefined) return;
  setCollapsed(path, false);
  if (!line) {
    viewer?.scrollTo({ type: 'item', id: path, align: 'start' });
    return;
  }
  const place: LinePlace = { path, side: side === 'L' ? 'deletions' : 'additions', line: Number(line) };
  markLanding(diff, place);
  showLine(diff, place, 'center');
}

type Landing = 'start' | 'center' | 'nearest';

/** How much is kept between a line and the edge when it only has to be in view: the height of the find bar. */
const MARGIN = 60;

/** Brings a line into view without leaving where the reader is: no new URL, nothing picked out. */
export function showLine(diff: Diff, { path, side, line }: LinePlace, align: Landing): void {
  const view = diffViewOf(diff).getState();
  view.setCollapsed(path, false);
  // Once the viewer has taken in that the file is open.
  requestAnimationFrame(() =>
    diffViewOf(diff)
      .getState()
      .viewer?.scrollTo({
        type: 'line',
        id: path,
        lineNumber: line,
        side,
        align,
        offset: align === 'nearest' ? MARGIN : 0,
      }),
  );
}

/** When the picked out line was last arrived at, or null when the reader has picked it by hand. */
let landedAt: number | null = null;
/** How long an arrival stays picked out, whatever the pointer does. */
const SEEN_AFTER = 1500;

/** Picks out a line that was arrived at. */
function markLanding(diff: Diff, { path, side, line }: LinePlace): void {
  landedAt = performance.now();
  diffViewOf(diff).setState({ selected: { id: path, range: { start: line, side, end: line, endSide: side } } });
}

/**
 * Lets go of the line arrived at, once it has been seen. To be called as the pointer moves over
 * lines: while any are picked out, the button for commenting stays with them.
 */
export function releaseLanding(diff: Diff): void {
  if (landedAt === null || performance.now() - landedAt < SEEN_AFTER) return;
  landedAt = null;
  diffViewOf(diff).setState({ selected: null });
}

/** Takes in what the reader has picked by hand. */
export function pickLines(diff: Diff, selected: CodeViewLineSelection | null): void {
  landedAt = null;
  diffViewOf(diff).setState({ selected });
}

/** Goes to a line and picks it out. */
export function goToLine(diff: Diff, place: LinePlace, align: Landing = 'center'): void {
  notePlace(diff, place.path, place);
  pinned = null;
  markLanding(diff, place);
  showLine(diff, place, align);
}

/** Goes to the top of a file, opened. */
export function goToFile(diff: Diff, path: string): void {
  notePlace(diff, path);
  pinned = path;
  diffViewOf(diff).getState().setCollapsed(path, false);
  diffViewOf(diff).setState({ currentFile: path, currentLine: null });
  requestAnimationFrame(() => diffViewOf(diff).getState().viewer?.scrollTo({ type: 'item', id: path, align: 'start' }));
}

/**
 * The file that counts as the one being read because the reader picked it. A file near the end
 * of the diff cannot reach the top, so going by the scroll position would mark another. The pick
 * holds until the reader scrolls.
 */
let pinned: string | null = null;

export function pinnedFile(): string | null {
  return pinned;
}

export function unpinFile(): void {
  pinned = null;
}
