import { Fragment, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { Diff } from '@/diff/openDiff';
import type { DiffFileSummary } from '@/diff/types';
import type { PendingComment } from '../../pendingReviewStore';
import type { ReviewThread } from '../../reviewThreads';
import { commentsOnFile } from '../comments/commentsOnFile';
import { LineComments } from '../comments/LineComments';
import { useLineSlots } from '../comments/useLineSlots';
import { useFilesView } from '../filesViewStore';
import { useFileRows } from './useFileRows';
import '@/diff/rows.css';
import '@/diff/syntax.css';

/** The height of a row that does not wrap, in pixels: the line height in rows.css. */
const ROW_HEIGHT = 20;

const NONE_OPEN: never[] = [];

interface FileRowsProps {
  diff: Diff;
  file: DiffFileSummary;
  collapsed: boolean;
  /** Whether to draw the rows in an idle moment, before the file is scrolled to. */
  drawAhead: boolean;
  /** The threads on this file. */
  threads: ReviewThread[] | undefined;
  /** The reader's comments on this file that wait for their review to be sent. */
  pending: PendingComment[] | undefined;
}

/**
 * The rows of a file's diff, and the comments between them.
 *
 * The rows are not React's. They are one string of markup from the worker, set as the inside of
 * a single element, and what happens to them afterwards goes through the DOM. Comments are
 * React's: each line that has some gets an element after it, and they are drawn into that.
 */
export function FileRows({ diff, file, collapsed, drawAhead, threads, pending }: FileRowsProps) {
  const element = useRef<HTMLDivElement>(null);
  const rows = useFileRows(diff, file, element, drawAhead);
  const composing = useFilesView(diff, view => view.composing.get(file.index)) ?? NONE_OPEN;
  const groups = commentsOnFile(threads, pending, composing);

  // By hand and not with `dangerouslySetInnerHTML`: React must never write the rows a second time,
  // which would take out what was put between them.
  useLayoutEffect(() => {
    if (rows !== undefined) element.current!.innerHTML = rows;
  }, [rows]);
  const slots = useLineSlots(element, rows !== undefined, file.digits, [...groups.keys()]);

  // What is on the file as a whole, or on a line the diff does not show, goes above the rows.
  const above = [...groups].filter(([name]) => name === '' || (rows !== undefined && !slots.has(name)));
  // The space the rows will take, kept for them until they are drawn.
  const size = { '--digits': file.digits, '--rows-height': `${file.rowCount * ROW_HEIGHT}px` } as CSSProperties;
  return (
    <>
      {above.length > 0 && !collapsed && (
        <div className="comments-above">
          {above.map(([name, group]) => (
            <Fragment key={name}>
              {name && <p className="muted">On line {name.slice(1)}, which this diff does not show</p>}
              <LineComments diff={diff} file={file} group={group} />
            </Fragment>
          ))}
        </div>
      )}
      <div ref={element} className="diff-rows" hidden={collapsed} style={size} />
      {[...groups].map(([name, group]) => {
        const slot = slots.get(name);
        return slot && createPortal(<LineComments diff={diff} file={file} group={group} />, slot, name);
      })}
    </>
  );
}
