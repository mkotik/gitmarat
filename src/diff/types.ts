export type DiffLineKind = 'context' | 'add' | 'delete';

export interface DiffLine {
  kind: DiffLineKind;
  /** The code, without the space, plus or minus that led the line in the diff. */
  text: string;
  /** Line number in the old file. 0 for an added line. */
  oldNumber: number;
  /** Line number in the new file. 0 for a deleted line. */
  newNumber: number;
  /** Set when the file ends on this line without a line break. */
  noNewline?: true;
}

export interface DiffHunk {
  /** The whole `@@ -5,6 +5,7 @@ func main() {` line. */
  header: string;
  lines: DiffLine[];
}

export type FileStatus = 'modified' | 'added' | 'deleted' | 'renamed' | 'copied';

/** One file of a diff, as parsed. Lives in the worker: the page gets a `DiffFileSummary`. */
export interface DiffFile {
  path: string;
  /** Where the file was before a rename or copy. */
  previousPath: string | null;
  status: FileStatus;
  binary: boolean;
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
}

/** What the page knows about a file without holding its lines. */
export interface DiffFileSummary {
  /** Position in the diff. Rows are asked for and delivered by it. */
  index: number;
  path: string;
  previousPath: string | null;
  status: FileStatus;
  binary: boolean;
  additions: number;
  deletions: number;
  /** Rows the file draws: its lines plus its hunk headers. Sizes the space kept for them. */
  rowCount: number;
  /** Width of the widest line number. */
  digits: number;
  /** `diff-` and the SHA-256 of the path: the fragment GitHub gives the file in its own URLs. */
  anchor: string;
}

/** A line of code with its place in the whole diff. The symbol index and the search read these. */
export interface CodeLine {
  /** Counts the lines of code of the whole diff, file after file. Its row in the page is `L` and this. */
  index: number;
  /** Position of its file in the diff. */
  file: number;
  path: string;
  kind: DiffLineKind;
  /** Its number in the new file, or in the old one for a deleted line. */
  number: number;
  text: string;
  /** Counts hunks. Lines with the same number stand next to each other in the file. */
  run: number;
}
