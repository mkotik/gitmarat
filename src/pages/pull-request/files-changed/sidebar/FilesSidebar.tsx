import type { Diff } from '@/diff/openDiff';
import { useCodeSearch } from '../codeSearchStore';
import { useFilesLayout } from '../filesLayoutStore';
import { FileTree } from './file-tree/FileTree';
import { FunctionsPane } from './functions/FunctionsPane';
import { SearchPane } from './search/SearchPane';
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
        <FunctionsPane diff={diff} />
      </div>
      <SidebarGrip />
    </aside>
  );
}
