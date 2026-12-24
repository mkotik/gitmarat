import type { DiffFileSummary } from '@/diff/types';

export interface TreeFolder {
  kind: 'folder';
  /** What the tree shows. Folders with nothing else in them are joined: `model/parsers`. */
  name: string;
  /** The whole path of the folder. */
  path: string;
  children: TreeNode[];
}

export interface TreeFile {
  kind: 'file';
  /** The file's name without its folders. */
  name: string;
  file: DiffFileSummary;
}

export type TreeNode = TreeFolder | TreeFile;

/** Arranges changed files as a tree of folders, the way GitHub's file tree does. */
export function buildFileTree(files: readonly DiffFileSummary[]): TreeNode[] {
  const root: TreeFolder = { kind: 'folder', name: '', path: '', children: [] };
  const folders = new Map<string, TreeFolder>([['', root]]);

  function folderAt(path: string): TreeFolder {
    let folder = folders.get(path);
    if (!folder) {
      const slash = path.lastIndexOf('/');
      folder = { kind: 'folder', name: path.slice(slash + 1), path, children: [] };
      folders.set(path, folder);
      folderAt(slash === -1 ? '' : path.slice(0, slash)).children.push(folder);
    }
    return folder;
  }

  for (const file of files) {
    const slash = file.path.lastIndexOf('/');
    const folder = folderAt(slash === -1 ? '' : file.path.slice(0, slash));
    folder.children.push({ kind: 'file', name: file.path.slice(slash + 1), file });
  }
  return tidy(root.children);
}

/** Joins each chain of folders that hold only one folder, and puts folders before files, by name. */
function tidy(nodes: TreeNode[]): TreeNode[] {
  return nodes
    .map(node => {
      if (node.kind === 'file') return node;
      let folder = node;
      while (folder.children.length === 1 && folder.children[0].kind === 'folder') {
        const only = folder.children[0];
        folder = { ...only, name: `${folder.name}/${only.name}` };
      }
      return { ...folder, children: tidy(folder.children) };
    })
    .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'folder' ? -1 : 1));
}
