import type { CodeView } from '@pierre/diffs';
import { diffViewOf } from './diffViewStore';
import { pinnedFile } from './goTo';
import type { LineName } from './lineName';
import type { Diff } from './openDiff';

/**
 * Notes the file and the line being read, for the tree and the functions panel to follow. That is
 * what is at the top of the viewer, except on the last screenful: there the place slides down to
 * the bottom, so that the last files, which can never reach the top, get their turn.
 */
export function noteReadingPosition(diff: Diff, viewer: CodeView<LineName, undefined>): void {
  const view = diffViewOf(diff);
  const { currentFile, currentLine } = view.getState();
  const anchor = viewer.captureScrollAnchor();
  let file = anchor && anchor.type !== 'position' ? anchor.id : diff.files[0].path;

  const height = viewer.getHeight();
  const furthest = viewer.getScrollHeight() - height;
  const left = furthest - viewer.getScrollTop();
  const reach = Math.min(height, furthest);
  if (reach > 0 && left < reach) {
    const at = viewer.getScrollTop() + (1 - left / reach) * height;
    for (const { id } of viewer.getRenderedItems()) if ((viewer.getTopForItem(id) ?? Infinity) <= at) file = id;
  }
  file = pinnedFile() ?? file;

  const line =
    anchor?.type === 'line' && anchor.id === file
      ? { path: file, side: anchor.side ?? 'additions', line: anchor.lineNumber }
      : null;
  if (file !== currentFile || line?.line !== currentLine?.line || line?.side !== currentLine?.side)
    view.setState({ currentFile: file, currentLine: line });
}
