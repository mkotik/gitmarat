import { createStore, useStore, type StoreApi } from 'zustand';
import type { Diff } from '@/diff/openDiff';
import type { CommentedLines } from '../pullRequestWrites';

/** Where the reader is in one diff, and how they have arranged its files. */
export interface FilesView {
  /** The files folded shut, by their index in the diff. */
  collapsed: ReadonlySet<number>;
  /** Files to draw even though they are not near the screen: something is about to go there. */
  drawn: ReadonlySet<number>;
  /** The file being read: the one under the tabs. */
  currentFile: number;
  /** The line at the top of what is being read, or null when there is none there. */
  currentLine: number | null;
  /** The boxes open for a new comment, by file. Null stands for the file as a whole. */
  composing: ReadonlyMap<number, readonly (CommentedLines | null)[]>;
  toggleCollapsed: (index: number) => void;
  setAllCollapsed: (collapsed: boolean) => void;
  /** Opens a file if it is folded and has it drawn wherever it is. */
  draw: (index: number) => void;
  compose: (index: number, lines: CommentedLines | null) => void;
  stopComposing: (index: number, lines: CommentedLines | null) => void;
}

/** Names the line a comment hangs under, as GitHub does in its URLs: `R12`, or `L12` in the old file. */
export function lineName({ side, line }: Pick<CommentedLines, 'side' | 'line'>): string {
  return `${side === 'LEFT' ? 'L' : 'R'}${line}`;
}

// A store for each diff, made when first asked for. It lasts as long as the diff does, so a
// pull request left and come back to has its files as they were, and it never has to be reset.
const views = new WeakMap<Diff, StoreApi<FilesView>>();

/** The view of a diff, for what is not a component. */
export function filesViewOf(diff: Diff): StoreApi<FilesView> {
  let view = views.get(diff);
  if (!view) {
    view = createStore<FilesView>(set => ({
      collapsed: new Set(),
      drawn: new Set(),
      currentFile: 0,
      currentLine: null,
      composing: new Map(),
      toggleCollapsed: index =>
        set(({ collapsed }) => {
          const next = new Set(collapsed);
          if (!next.delete(index)) next.add(index);
          return { collapsed: next };
        }),
      setAllCollapsed: collapsed => set({ collapsed: new Set(collapsed ? diff.files.keys() : []) }),
      draw: index =>
        set(({ collapsed, drawn }) => {
          if (drawn.has(index) && !collapsed.has(index)) return {};
          const next = new Set(collapsed);
          next.delete(index);
          return { collapsed: next, drawn: new Set(drawn).add(index) };
        }),
      compose: (index, lines) =>
        set(({ composing }) => {
          const others = (composing.get(index) ?? []).filter(open => !sameLines(open, lines));
          return { composing: new Map(composing).set(index, [...others, lines]) };
        }),
      stopComposing: (index, lines) =>
        set(({ composing }) => ({
          composing: new Map(composing).set(
            index,
            (composing.get(index) ?? []).filter(open => !sameLines(open, lines)),
          ),
        })),
    }));
    views.set(diff, view);
  }
  return view;
}

/** Whether two comment boxes hang in the same place, where there is room for one. */
function sameLines(one: CommentedLines | null, two: CommentedLines | null): boolean {
  return one === two || (one !== null && two !== null && lineName(one) === lineName(two));
}

/**
 * Reads one thing from a diff's view. A component redraws only when that thing changes: a file
 * asks whether it is collapsed, and folding another file leaves it alone.
 */
export function useFilesView<T>(diff: Diff, selector: (view: FilesView) => T): T {
  return useStore(filesViewOf(diff), selector);
}
