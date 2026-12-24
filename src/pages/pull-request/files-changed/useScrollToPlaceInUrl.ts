import { useEffect } from 'react';
import type { Diff } from '@/diff/openDiff';
import { bringIntoView, drawnRow } from './code/goTo';
import { filesViewOf } from './filesViewStore';

/**
 * A URL can end in `#diff-` and a file's hash, as GitHub's links to a file do, and after that in a
 * line: `R12`, or `L12` in the old file. The browser looks for the file when the page opens, which
 * is before the diff has loaded, so this goes there once the files are there.
 */
export function useScrollToPlaceInUrl(diff: Diff | undefined): void {
  useEffect(() => {
    const place = /^#(diff-[0-9a-f]{64})(?:([LR])(\d+))?/.exec(window.location.hash);
    const file = diff?.files.find(({ anchor }) => anchor === place?.[1]);
    if (!diff || !place || !file) return;
    const [, anchor, side, number] = place;
    const section = document.getElementById(anchor)!;
    section.scrollIntoView();
    if (!number) return;

    async function goToNumber(): Promise<void> {
      filesViewOf(diff!).getState().draw(file!.index);
      const line = await diff!.ask('lineNumbered', {
        file: file!.index,
        side: side as 'L' | 'R',
        number: Number(number),
      });
      const row = line === null ? null : await drawnRow(diff!, file!.index, line);
      if (!row) return;
      await bringIntoView(row, 'center');
      row.classList.add('landed');
    }
    void goToNumber();
  }, [diff]);
}
