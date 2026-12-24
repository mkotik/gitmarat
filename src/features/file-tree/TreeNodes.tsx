import { ChevronDownIcon, FileDirectoryFillIcon } from '@primer/octicons-react';
import type { Diff } from '@/features/diff-viewer/openDiff';
import type { TreeNode } from './buildFileTree';
import { TreeFileRow } from './TreeFileRow';

interface TreeNodesProps {
  diff: Diff;
  nodes: TreeNode[];
}

/** One level of the tree. A folder opens and closes, and holds the next level. */
export function TreeNodes({ diff, nodes }: TreeNodesProps) {
  return (
    <ul>
      {nodes.map(node =>
        node.kind === 'folder' ? (
          <li key={node.path}>
            <details open>
              <summary>
                <ChevronDownIcon className="file-tree-chevron" />
                <FileDirectoryFillIcon className="file-tree-folder" />
                <span>{node.name}</span>
              </summary>
              <TreeNodes diff={diff} nodes={node.children} />
            </details>
          </li>
        ) : (
          <li key={node.file.path}>
            <TreeFileRow diff={diff} node={node} />
          </li>
        ),
      )}
    </ul>
  );
}
