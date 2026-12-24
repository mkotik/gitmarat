/** `context` is a line both versions of a file have. */
export type DiffLineKind = 'context' | 'add' | 'delete';

/** A line of code with its place in the whole diff. The symbols and the search read these. */
export interface CodeLine {
  /** Counts the lines of code of the whole diff, file after file. */
  index: number;
  path: string;
  kind: DiffLineKind;
  /** Its number in the new file, or in the old one for a deleted line. */
  number: number;
  /** Its number in the old file, when it is in both. */
  oldNumber?: number;
  text: string;
  /** Counts hunks. Lines with the same number stand next to each other in the file. */
  run: number;
}
