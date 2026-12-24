import { useEffect, useRef, useState } from 'react';
import { keepInSight } from '@/components/keepInSight';
import { useDiffView } from '@/features/diff-viewer/diffViewStore';
import type { Diff } from '@/features/diff-viewer/openDiff';
import { buildFileTree } from './buildFileTree';
import { TreeNodes } from './TreeNodes';
import './FileTree.css';

interface FileTreeProps {
  diff: Diff;
}

/**
 * The changed files as folders and files, with a box to filter them. Clicking a file goes to its
 * diff, and the file being read is marked as the page scrolls.
 */
export function FileTree({ diff }: FileTreeProps) {
  const [filter, setFilter] = useState('');
  const currentFile = useDiffView(diff, view => view.currentFile);
  const list = useRef<HTMLDivElement>(null);
  const wanted = filter.trim().toLowerCase();
  const files = wanted ? diff.files.filter(file => file.path.toLowerCase().includes(wanted)) : diff.files;

  useEffect(() => {
    const row = list.current!.querySelector('[aria-current]');
    // A row in a folder that is closed has no box, and nothing to scroll to.
    if (row?.checkVisibility()) keepInSight(list.current!, row);
  }, [currentFile]);

  return (
    <nav className="file-tree" aria-label="Changed files">
      <input
        className="text-input"
        type="search"
        placeholder="Filter files"
        aria-label="Filter files"
        value={filter}
        onChange={event => setFilter(event.target.value)}
      />
      <div ref={list} className="file-tree-list">
        {files.length === 0 ? (
          <p className="muted">No files match.</p>
        ) : (
          <TreeNodes diff={diff} nodes={buildFileTree(files)} />
        )}
      </div>
    </nav>
  );
}
