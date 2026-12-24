import { FoldIcon, SearchIcon, SidebarCollapseIcon, SidebarExpandIcon, UnfoldIcon } from '@primer/octicons-react';
import { DiffStat } from '@/components/DiffStat';
import { closeSearch, openSearch, useCodeSearch } from '@/features/code-search/codeSearchStore';
import { useDiffView } from '@/features/diff-viewer/diffViewStore';
import type { Diff } from '@/features/diff-viewer/openDiff';
import { useFilesLayout } from './filesLayoutStore';

interface FilesToolbarProps {
  diff: Diff;
}

/** The bar above the diffs: show or hide the sidebar, search, the totals, and collapse or expand every file. */
export function FilesToolbar({ diff }: FilesToolbarProps) {
  const sidebarOpen = useFilesLayout(layout => layout.sidebarOpen);
  const searchOpen = useCodeSearch(state => state.searchOpen);
  // While the search has its place, the button brings the tree back.
  const treeShown = sidebarOpen && !searchOpen;
  const allCollapsed = useDiffView(diff, view => view.collapsed.size === diff.files.length);
  const setAllCollapsed = useDiffView(diff, view => view.setAllCollapsed);

  let additions = 0;
  let deletions = 0;
  for (const file of diff.files) {
    additions += file.additions;
    deletions += file.deletions;
  }
  const treeLabel = treeShown ? 'Hide file tree' : 'Show file tree';

  function toggleTree(): void {
    closeSearch();
    useFilesLayout.setState({ sidebarOpen: !treeShown });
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
