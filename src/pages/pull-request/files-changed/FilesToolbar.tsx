import { FoldIcon, SearchIcon, SidebarCollapseIcon, SidebarExpandIcon, UnfoldIcon } from '@primer/octicons-react';
import type { Diff } from '@/diff/openDiff';
import { DiffStat } from '../components/DiffStat';
import { closeSearch, openSearch, useCodeSearch } from './codeSearchStore';
import { useFilesLayout } from './filesLayoutStore';
import { useFilesView } from './filesViewStore';

interface FilesToolbarProps {
  diff: Diff;
}

/** The bar above the diffs: show or hide the sidebar, search, the totals, and collapse or expand every file. */
export function FilesToolbar({ diff }: FilesToolbarProps) {
  const treeShown = useFilesLayout(layout => layout.sidebarOpen);
  const searchOpen = useCodeSearch(state => state.searchOpen);
  const allCollapsed = useFilesView(diff, view => view.collapsed.size === diff.files.length);
  const setAllCollapsed = useFilesView(diff, view => view.setAllCollapsed);

  let additions = 0;
  let deletions = 0;
  for (const file of diff.files) {
    additions += file.additions;
    deletions += file.deletions;
  }
  const treeLabel = treeShown ? 'Hide file tree' : 'Show file tree';

  /** From the search, the button brings the tree back. */
  function toggleTree(): void {
    if (searchOpen && treeShown) closeSearch();
    else useFilesLayout.setState({ sidebarOpen: !treeShown });
  }

  return (
    <div className="files-toolbar">
      <button className="button icon" type="button" title={treeLabel} aria-label={treeLabel} onClick={toggleTree}>
        {treeShown ? <SidebarExpandIcon /> : <SidebarCollapseIcon />}
      </button>
      <button
        className="button icon"
        type="button"
        title="Search all files (Cmd+Shift+F)"
        aria-label="Search all files"
        onClick={openSearch}
      >
        <SearchIcon />
      </button>
      <strong>
        {diff.files.length.toLocaleString('en-US')} {diff.files.length === 1 ? 'file' : 'files'} changed
      </strong>
      <DiffStat additions={additions} deletions={deletions} />
      <button className="button" type="button" onClick={() => setAllCollapsed(!allCollapsed)}>
        {allCollapsed ? <UnfoldIcon /> : <FoldIcon />}
        {allCollapsed ? 'Expand all' : 'Collapse all'}
      </button>
    </div>
  );
}
