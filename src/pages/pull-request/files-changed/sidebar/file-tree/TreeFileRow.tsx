import type { Diff } from '@/diff/openDiff';
import { goToFile } from '../../code/goTo';
import { useFilesView } from '../../filesViewStore';
import type { TreeFile } from './buildFileTree';
import { FileStatusIcon } from './FileStatusIcon';

interface TreeFileRowProps {
  diff: Diff;
  node: TreeFile;
}

/** A file in the tree, marked while it is the one being read. */
export function TreeFileRow({ diff, node: { name, file } }: TreeFileRowProps) {
  const current = useFilesView(diff, view => view.currentFile === file.index);
  return (
    <a
      href={`#${file.anchor}`}
      title={file.path}
      aria-current={current ? 'location' : undefined}
      onClick={event => {
        // With a modifier it is a link to the file like any other.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        goToFile(diff, file.index);
      }}
    >
      <FileStatusIcon status={file.status} />
      <span>{name}</span>
    </a>
  );
}
