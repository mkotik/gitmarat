import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import type { Diff } from '@/diff/openDiff';
import type { DiffFileSummary } from '@/diff/types';
import { useFilesView } from '../filesViewStore';
import { whenIdle } from './whenIdle';
import { whenNearViewport } from './whenNearViewport';

/**
 * The markup of a file's rows, to put inside `element`, once there is reason to draw them.
 *
 * A file near the viewport is drawn at once, and the worker is told to do its rows next. The
 * other files wait for an idle moment (`drawAhead`), to be scrolled to, or to be gone to (`draw` in
 * the view), so opening a large
 * pull request never means building all of it before the first paint.
 */
export function useFileRows(
  diff: Diff,
  file: DiffFileSummary,
  element: RefObject<HTMLDivElement | null>,
  drawAhead: boolean,
): string | undefined {
  const rows = useSyncExternalStore(
    listener => diff.subscribe(file.index, listener),
    () => diff.rows(file.index),
  );
  const askedFor = useFilesView(diff, view => view.drawn.has(file.index));
  const [reached, setReached] = useState(false);
  const wanted = reached || askedFor;
  const arrived = rows !== undefined;

  useEffect(() => {
    if (wanted && arrived) return;
    // Watched until the rows are here, not only until they are wanted: a file drawn ahead and
    // then scrolled to still has to jump the worker's queue.
    const stopWatching = whenNearViewport(element.current!, () => {
      diff.prioritize(file.index);
      setReached(true);
    });
    const stopWaiting = drawAhead && !wanted ? whenIdle(file.rowCount, () => setReached(true)) : undefined;
    return () => {
      stopWatching();
      stopWaiting?.();
    };
  }, [diff, file, element, drawAhead, wanted, arrived]);

  return wanted && arrived ? rows : undefined;
}
