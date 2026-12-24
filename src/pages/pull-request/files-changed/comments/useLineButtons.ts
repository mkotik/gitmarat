import { useEffect, type RefObject } from 'react';
import type { Diff } from '@/diff/openDiff';
import { showToast } from '@/shared/toastStore';
import { noteInUrl } from '../code/goTo';
import { fileOf, numberOf } from '../code/rows';
import { filesViewOf } from '../filesViewStore';
import { linesOf, rowsBetween } from './lineRange';
import './lineButtons.css';

/**
 * The buttons of the line under the pointer: one to comment on it, which drags over more lines,
 * and one to copy where it is. There is one pair for the whole diff, moved to the line in use.
 * A click on a line's number puts the line in the URL.
 */
export function useLineButtons(diff: Diff | undefined, files: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = files.current;
    if (!diff || !element) return;
    const comment = createButton('line-comment-button', 'Comment on this line. Drag for more lines.');
    const copy = createButton('line-copy-button', 'Copy file name and line');
    /** The row the drag started on, and the rows it is over now. */
    let start: HTMLElement | null = null;
    let picked: HTMLElement[] = [];

    function pick(rows: HTMLElement[]): void {
      for (const row of picked) row.classList.remove('picked');
      picked = rows;
      for (const row of picked) row.classList.add('picked');
    }

    function over(event: PointerEvent): void {
      const row = (event.target as Element).closest<HTMLElement>('.line');
      if (!row) return;
      if (start) {
        if (fileOf(row) === fileOf(start)) pick(rowsBetween(start, row));
      } else if (!event.buttons && comment.parentElement !== row) row.append(comment, copy);
    }

    function pressed(event: PointerEvent): void {
      if (event.target !== comment || event.button !== 0) return;
      // Dragging over lines must not select their text.
      event.preventDefault();
      // A finger is captured by what it pressed, and would never be over another line.
      if (comment.hasPointerCapture(event.pointerId)) comment.releasePointerCapture(event.pointerId);
      start = comment.parentElement!;
      pick([start]);
    }

    function released(): void {
      if (!start) return;
      const rows = picked;
      const file = fileOf(start);
      start = null;
      pick([]);
      filesViewOf(diff!).getState().compose(file, linesOf(rows));
    }

    function clicked(event: MouseEvent): void {
      const target = event.target as HTMLElement;
      if (target === copy) {
        const row = copy.parentElement!;
        const place = `${diff!.files[fileOf(row)].path}:${numberOf(row).line}`;
        void navigator.clipboard.writeText(place).then(() => showToast({ text: `Copied ${place}` }));
      } else if (target === comment && event.detail === 0) {
        // A press of the keyboard or of an assistive tool, which has no pointer to follow.
        const row = comment.parentElement!;
        filesViewOf(diff!)
          .getState()
          .compose(fileOf(row), linesOf([row]));
      } else if (target.matches('.line') && getSelection()?.isCollapsed) {
        const gutter = parseFloat(getComputedStyle(target, '::before').width);
        if (event.clientX - target.getBoundingClientRect().left < gutter) noteInUrl(diff!, fileOf(target), target);
      }
    }

    const listening = new AbortController();
    const { signal } = listening;
    element.addEventListener('pointerover', over, { signal });
    element.addEventListener('pointerdown', pressed, { signal });
    element.addEventListener('click', clicked, { signal });
    window.addEventListener('pointerup', released, { signal });
    return () => {
      listening.abort();
      comment.remove();
      copy.remove();
      pick([]);
    };
  }, [diff, files]);
}

function createButton(className: string, label: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.title = label;
  button.setAttribute('aria-label', label);
  // The lines are read as text. These would be in the way of the tab key on every one of them.
  button.tabIndex = -1;
  return button;
}
