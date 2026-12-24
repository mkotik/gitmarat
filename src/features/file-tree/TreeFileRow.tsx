import { useDiffView } from '@/features/diff-viewer/diffViewStore';
import { goToFile } from '@/features/diff-viewer/goTo';
import type { Diff } from '@/features/diff-viewer/openDiff';
import type { TreeFile } from './buildFileTree';
import { FileStatusIcon } from './FileStatusIcon';

interface TreeFileRowProps {
  diff: Diff;
  node: TreeFile;
}

/** A file in the tree, marked while it is the one being read. */
export function TreeFileRow({ diff, node: { name, file } }: TreeFileRowProps) {
  const current = useDiffView(diff, view => view.currentFile === file.path);
  const anchor = useDiffView(diff, view => view.anchors.get(file.path));
  return (
    <a
      href={anchor && `#${anchor}`}
      title={file.path}
      aria-current={current ? 'location' : undefined}
      onClick={event => {
        // With a modifier it is a link to the file like any other.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        goToFile(diff, file.path);
      }}
    >
      <FileStatusIcon status={file.status} />
      <span>{name}</span>
    </a>
  );
}
