import { parsePatchFiles, type FileDiffMetadata } from '@pierre/diffs';
import type { Remote } from 'comlink';
import type { CodeIndex } from '@/features/code-index/CodeIndex';
import { openCodeIndex } from '@/features/code-index/openCodeIndex';

export type FileStatus = 'modified' | 'added' | 'deleted' | 'renamed';

export interface DiffFile {
  path: string;
  /** Where the file was before a rename. */
  previousPath: string | null;
  status: FileStatus;
  additions: number;
  deletions: number;
  /** Why there are no lines to show, when there are none. */
  note: string | null;
  /** The file as the diff library has parsed it. */
  metadata: FileDiffMetadata;
}

/** A diff that is open: its files, and a worker that knows its code. */
export interface Diff {
  files: DiffFile[];
  code: Promise<Remote<CodeIndex>>;
}

const statuses: Record<FileDiffMetadata['type'], FileStatus> = {
  change: 'modified',
  new: 'added',
  deleted: 'deleted',
  'rename-pure': 'renamed',
  'rename-changed': 'renamed',
};

/** How the id of an empty file starts in Git. */
const EMPTY_FILE = 'e69de29';

function noteOf({ hunks, type, mode, prevMode, newObjectId, prevObjectId }: FileDiffMetadata): string | null {
  if (hunks.length > 0) return null;
  if (type === 'rename-pure') return 'Renamed without changes';
  const content = type === 'deleted' ? prevObjectId : newObjectId;
  if (content?.startsWith(EMPTY_FILE)) return 'Empty file';
  return prevMode && !content ? `Mode changed from ${prevMode} to ${mode}` : 'Binary file not shown';
}

/** Opens the text of `git diff`. */
export function openDiff(text: string): Diff {
  const files = parsePatchFiles(text)
    .flatMap(patch => patch.files)
    .map((metadata): DiffFile => {
      let additions = 0;
      let deletions = 0;
      for (const { additionLines, deletionLines } of metadata.hunks) {
        additions += additionLines;
        deletions += deletionLines;
      }
      const { name: path, prevName: previousPath = null, type } = metadata;
      return { path, previousPath, status: statuses[type], additions, deletions, note: noteOf(metadata), metadata };
    });
  return { files, code: openCodeIndex(files.map(({ metadata }) => metadata)) };
}
