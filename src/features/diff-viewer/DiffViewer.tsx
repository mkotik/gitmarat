import type { CodeViewDiffItem, CodeViewItem } from '@pierre/diffs';
import { CodeView, type CodeViewReactOptions } from '@pierre/diffs/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ReviewThread } from '@/features/comments/reviewThreads';
import type { PendingComment } from '@/features/review/pendingReviewStore';
import { groupComments, showsLine, type CommentGroup } from './comments/groupComments';
import { LineComments } from './comments/LineComments';
import { pickedLines } from './comments/pickedLines';
import { DiffFileHeader } from './DiffFileHeader';
import { diffViewOf, useDiffView } from './diffViewStore';
import { notePlace, pickLines, releaseLanding, unpinFile } from './goTo';
import { HighlightWorkers } from './HighlightWorkers';
import type { LineName } from './lineName';
import type { Diff } from './openDiff';
import { paintMatches } from './paintMatches';
import { noteReadingPosition } from './readingPosition';
import { themes } from './theme';
import { useLinkedPlace } from './useLinkedPlace';
import { viewerCss } from './viewerCss';
import './DiffViewer.css';

/** Both in pixels, and both as the stylesheets have them: the viewer works out where files are from them. */
const HEADER_HEIGHT = 44;
const LINE_HEIGHT = 20;

type Item = CodeViewDiffItem<LineName>;
type CommentsByFile = ReadonlyMap<string, ReadonlyMap<LineName, CommentGroup>>;

/** The line of the diff library that comments hang under. Line 0 is above the first. */
function annotationsOf(file: Item['fileDiff'], comments: ReadonlyMap<LineName, CommentGroup> | undefined) {
  return Array.from(comments?.keys() ?? [], (name): NonNullable<Item['annotations']>[number] => ({
    side: name.startsWith('L') ? 'deletions' : 'additions',
    lineNumber: showsLine(file, name) ? Number(name.slice(1)) : 0,
    metadata: name,
  }));
}

/**
 * Brings the viewer's items up to date with what is folded and which lines have comments. What
 * the comments say is not its business. An item that stays the same stays the same object, and
 * one that changes gets a new version, by which the viewer knows to draw it again.
 */
function updateItems(items: readonly Item[], collapsed: ReadonlySet<string>, comments: CommentsByFile) {
  let changed = false;
  const next = items.map(item => {
    const folded = collapsed.has(item.id);
    const annotations = annotationsOf(item.fileDiff, comments.get(item.id));
    const same =
      folded === item.collapsed &&
      annotations.length === item.annotations?.length &&
      annotations.every(({ metadata }, at) => metadata === item.annotations![at].metadata);
    if (same) return item;
    changed = true;
    return { ...item, collapsed: folded, annotations, version: item.version! + 1 };
  });
  return changed ? next : items;
}

interface DiffViewerProps {
  diff: Diff;
  /** The threads on each file, by its path. */
  threads: ReadonlyMap<string, ReviewThread[]>;
  /** The reader's comments that wait for their review to be sent, by the path of their file. */
  pending: ReadonlyMap<string, PendingComment[]>;
  /** Whether long lines wrap. Off, they scroll sideways. */
  wrap: boolean;
  /** What scrolls away above the first file. */
  above: ReactNode;
  /** What hangs from the header of a file, over its code. */
  renderUnderHeader: (path: string) => ReactNode;
}

/**
 * Every file of a diff, one under another, in a scroller of their own. `CodeView` of
 * `@pierre/diffs` does the work: it draws only the lines near the screen, however many there are.
 * What is particular to this app goes in through its options: headers, comments and marks.
 */
export function DiffViewer({ diff, threads, pending, wrap, above, renderUnderHeader }: DiffViewerProps) {
  const view = diffViewOf(diff);
  const collapsed = useDiffView(diff, state => state.collapsed);
  const composing = useDiffView(diff, state => state.composing);
  const selected = useDiffView(diff, state => state.selected);
  const marked = useDiffView(diff, state => state.marked);
  const readingFrame = useRef(0);

  const files = new Map(diff.files.map(file => [file.path, file]));
  const comments: CommentsByFile = new Map(
    diff.files.map(({ path }) => [path, groupComments(threads.get(path), pending.get(path), composing.get(path))]),
  );
  const [items, setItems] = useState<readonly Item[]>(() => {
    const untouched = diff.files.map(({ path, metadata }): Item => ({
      type: 'diff',
      id: path,
      fileDiff: metadata,
      version: 0,
    }));
    return updateItems(untouched, collapsed, comments);
  });
  useLayoutEffect(() => setItems(before => updateItems(before, collapsed, comments)), [collapsed, comments]);

  useLinkedPlace(diff);
  useEffect(() => paintMatches(view.getState()), [view, marked]);

  const options: CodeViewReactOptions<LineName, undefined> = {
    theme: themes,
    diffStyle: 'unified',
    diffIndicators: 'classic',
    hunkSeparators: 'metadata',
    overflow: wrap ? 'wrap' : 'scroll',
    stickyHeaders: true,
    enableLineSelection: true,
    enableGutterUtility: true,
    lineHoverHighlight: 'disabled',
    itemMetrics: { diffHeaderHeight: HEADER_HEIGHT, lineHeight: LINE_HEIGHT },
    layout: { paddingTop: 0, paddingBottom: 64, gap: 16 },
    searchOptions: { disableShortcuts: true },
    unsafeCSS: viewerCss,
    onGutterUtilityClick: (range, { item }) => {
      if (item.type !== 'diff') return;
      view.getState().compose(item.id, pickedLines(item.fileDiff, range));
      // The library goes on to pick these lines out. They have been dealt with.
      queueMicrotask(() => pickLines(diff, null));
    },
    onLineNumberClick: (clicked, { item }) => {
      if (clicked.type !== 'diff-line') return;
      notePlace(diff, item.id, { path: item.id, side: clicked.annotationSide, line: clicked.lineNumber });
    },
    onLineEnter: () => releaseLanding(diff),
    onPostRender: (_node, _instance, _phase, { item }) => {
      if (view.getState().marked?.path === item.id) paintMatches(view.getState());
    },
  };

  return (
    <HighlightWorkers>
      {/* Any of these is the reader moving on from the file they picked. */}
      <div className="diff-viewer" onWheel={unpinFile} onTouchMove={unpinFile} onPointerDown={unpinFile}>
        <CodeView<LineName>
          ref={view.getState().setViewer}
          className="diff-viewer-scroller"
          items={items}
          options={options}
          selectedLines={selected}
          onSelectedLinesChange={lines => pickLines(diff, lines)}
          onScroll={(scrollTop, viewer) => {
            slidePageHeader(scrollTop);
            // The viewer draws in the frame to come and knows where it is after that.
            readingFrame.current ||= requestAnimationFrame(() => {
              readingFrame.current = requestAnimationFrame(() => {
                readingFrame.current = 0;
                noteReadingPosition(diff, viewer);
              });
            });
          }}
          renderCodeViewHeader={() => above}
          renderCustomHeader={({ id }: CodeViewItem<LineName>) => (
            <DiffFileHeader diff={diff} file={files.get(id)!}>
              {renderUnderHeader(id)}
            </DiffFileHeader>
          )}
          renderAnnotation={({ metadata: name }, _file, { id }) => {
            const group = comments.get(id)?.get(name);
            return group && <LineComments diff={diff} file={files.get(id)!} name={name} group={group} />;
          }}
        />
      </div>
    </HighlightWorkers>
  );
}

/**
 * The files scroll in a box that fills the window under the tabs, and the page itself is taller
 * than the window by the header above them. Scrolling the files takes that header out of the way
 * first, and coming back to their top brings it back, so the two feel like one page.
 */
function slidePageHeader(scrollTop: number): void {
  const header = document.documentElement.scrollHeight - innerHeight;
  const wanted = Math.min(scrollTop, header);
  if (scrollTop >= header ? window.scrollY < header : window.scrollY !== wanted) window.scrollTo(0, wanted);
}
