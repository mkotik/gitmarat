import type { CodeViewLineSelection } from '@pierre/diffs';
import type { CodeViewHandle } from '@pierre/diffs/react';
import { createStore, useStore, type StoreApi } from 'zustand';
import type { LinePlace, Match } from '@/features/code-index/types';
import type { CommentedLines } from '@/github/mutations';
import { lineName, type LineName } from './lineName';
import type { Diff } from './openDiff';

/** Matches of a search to mark in one file. */
export interface MarkedMatches {
  path: string;
  matches: Match[];
  /** The ones being looked at. */
  current: Match[];
}

/** Where the reader is in one diff, and how they have arranged it. Files go by their path. */
export interface DiffView {
  /** The viewer on screen, for scrolling it. Null while there is none. */
  viewer: CodeViewHandle<LineName, undefined> | null;
  /** The files folded shut. */
  collapsed: ReadonlySet<string>;
  /** The file being read: the one at the top. */
  currentFile: string;
  /** The line at the top of what is being read, or null when there is none there. */
  currentLine: LinePlace | null;
  /** The lines picked out: the ones the URL names, or that were gone to. */
  selected: CodeViewLineSelection | null;
  /** What the find bar or the search has found. */
  marked: MarkedMatches | null;
  /** The boxes open for a new comment, by file. Null stands for the file as a whole. */
  composing: ReadonlyMap<string, readonly (CommentedLines | null)[]>;
  /** The fragment GitHub's URLs have for each file. They take a moment to work out. */
  anchors: ReadonlyMap<string, string>;
  setViewer: (viewer: DiffView['viewer']) => void;
  setCollapsed: (path: string, collapsed: boolean) => void;
  setAllCollapsed: (collapsed: boolean) => void;
  compose: (path: string, lines: CommentedLines | null) => void;
  stopComposing: (path: string, lines: CommentedLines | null) => void;
}

const encoder = new TextEncoder();

/** `diff-` and the SHA-256 of a file's path. */
async function anchorOf(path: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(path));
  return `diff-${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

// A store for each diff, made when first asked for. It lasts as long as the diff does, so a
// pull request left and come back to has its files as they were, and it never has to be reset.
const views = new WeakMap<Diff, StoreApi<DiffView>>();

/** The view of a diff, for what is not a component. */
export function diffViewOf(diff: Diff): StoreApi<DiffView> {
  const known = views.get(diff);
  if (known) return known;
  const view = createStore<DiffView>(set => ({
    viewer: null,
    collapsed: new Set(),
    currentFile: diff.files[0]?.path ?? '',
    currentLine: null,
    selected: null,
    marked: null,
    composing: new Map(),
    anchors: new Map(),
    setViewer: viewer => set({ viewer }),
    setCollapsed: (path, folded) =>
      set(({ collapsed }) => {
        if (collapsed.has(path) === folded) return {};
        const next = new Set(collapsed);
        if (folded) next.add(path);
        else next.delete(path);
        return { collapsed: next };
      }),
    setAllCollapsed: folded => set({ collapsed: new Set(folded ? diff.files.map(({ path }) => path) : []) }),
    compose: (path, lines) =>
      set(({ composing }) => ({
        composing: new Map(composing).set(path, [...without(composing, path, lines), lines]),
      })),
    stopComposing: (path, lines) =>
      set(({ composing }) => ({ composing: new Map(composing).set(path, without(composing, path, lines)) })),
  }));
  views.set(diff, view);
  void Promise.all(diff.files.map(async ({ path }) => [path, await anchorOf(path)] as const)).then(anchors =>
    view.setState({ anchors: new Map(anchors) }),
  );
  return view;
}

/** The open boxes of a file less the one in this place, where there is room for one. */
function without(composing: DiffView['composing'], path: string, lines: CommentedLines | null) {
  return (composing.get(path) ?? []).filter(open => lineName(open) !== lineName(lines));
}

/**
 * Reads one thing from a diff's view. A component redraws only when that thing changes: a row of
 * the file tree asks whether its file is the current one, and the others are left alone.
 */
export function useDiffView<T>(diff: Diff, selector: (view: DiffView) => T): T {
  return useStore(diffViewOf(diff), selector);
}
