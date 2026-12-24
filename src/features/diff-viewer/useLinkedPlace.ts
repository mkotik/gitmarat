import { useEffect } from 'react';
import { diffViewOf, useDiffView } from './diffViewStore';
import { goToPlaceInUrl, isNotingPlace, type DiffHistoryState } from './goTo';
import type { Diff } from './openDiff';

/**
 * A URL can end in `#diff-` and a file's hash, as GitHub's links to a file do, and after that in a
 * line: `R12`, or `L12` in the old file. This goes there when the diff opens, and follows the
 * browser's Back and Forward buttons.
 */
export function useLinkedPlace(diff: Diff): void {
  const ready = useDiffView(diff, view => view.viewer !== null && view.anchors.size > 0);
  useEffect(() => {
    if (!ready) return;
    goToPlaceInUrl(diff);
    function follow(event: PopStateEvent): void {
      if (isNotingPlace()) return;
      const { diffScroll } = (event.state ?? {}) as DiffHistoryState;
      if (diffScroll) diffViewOf(diff).getState().viewer?.scrollToAnchor(diffScroll);
      else goToPlaceInUrl(diff);
    }
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, [diff, ready]);
}
