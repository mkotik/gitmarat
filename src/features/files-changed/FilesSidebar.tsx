import { useCodeSearch } from '@/features/code-search/codeSearchStore';
import { SearchPane } from '@/features/code-search/SearchPane';
import { useDiffView } from '@/features/diff-viewer/diffViewStore';
import type { Diff } from '@/features/diff-viewer/openDiff';
import { FileTree } from '@/features/file-tree/FileTree';
import { FunctionsPanel } from '@/features/functions-panel/FunctionsPanel';
import { useFilesLayout } from './filesLayoutStore';
import { SidebarGrip } from './SidebarGrip';
import { SidebarPane } from './SidebarPane';
import './FilesSidebar.css';

interface FilesSidebarProps {
  diff: Diff;
}

/** The file tree over the functions of the file being read, or the search in their place. */
export function FilesSidebar({ diff }: FilesSidebarProps) {
  const searchOpen = useCodeSearch(state => state.searchOpen);
  const filesPaneOpen = useFilesLayout(layout => layout.filesPaneOpen);
  const functionsPaneOpen = useFilesLayout(layout => layout.functionsPaneOpen);
  const currentFile = useDiffView(diff, view => view.currentFile);
  return (
    <aside className="files-sidebar">
      {searchOpen && <SearchPane diff={diff} />}
      {/* Hidden rather than gone, so the tree keeps its filter and its folders. */}
      <div className="sidebar-panes" hidden={searchOpen}>
        <SidebarPane
          title="Files"
          open={filesPaneOpen}
          onToggle={() => useFilesLayout.setState({ filesPaneOpen: !filesPaneOpen })}
        >
          <FileTree diff={diff} />
        </SidebarPane>
        <SidebarPane
          title="Functions"
          about={currentFile.slice(currentFile.lastIndexOf('/') + 1)}
          open={functionsPaneOpen}
          onToggle={() => useFilesLayout.setState({ functionsPaneOpen: !functionsPaneOpen })}
        >
          <FunctionsPanel diff={diff} />
        </SidebarPane>
      </div>
      <SidebarGrip />
    </aside>
  );
}
