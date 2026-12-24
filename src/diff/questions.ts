import type { Search } from './searchPattern';
import type { Access, PackageName } from './symbols/types';
import type { DiffLineKind } from './types';

/*
 * What the page can ask the worker about the code of a diff, and what it gets back. The page
 * holds no lines, only rows of markup. In all of these `line` is the `index` of a `CodeLine`,
 * which is also what a row of the page is named after.
 */

/** A word in a line of code. */
export interface WordAt {
  line: number;
  column: number;
  name: string;
  /** The word is the path in quotes of an import: `'./card'`. */
  module?: boolean;
}

/** Where a name is defined. */
export interface Definition {
  file: number;
  /** The line, or null when only the file is known, as for an import path. */
  line: { line: number; number: number; column: number; name: string } | null;
  /** The word asked about is the one that declares the name. */
  here: boolean;
}

/** A stretch of a line of code to show somewhere else, in its colours. */
export interface QuotedCode {
  line: number;
  /** The column it starts at. */
  from: number;
  html: string;
}

/** What a type is made of, a member to a row. */
export interface TypeMembers {
  /** Set when these are the members of the type of the variable asked about, not of the name itself. */
  of: string | null;
  members: QuotedCode[][];
  /** How many more there are. */
  more: number;
  /** The type closes in the hunk it opens in, so this is all of it. */
  whole: boolean;
}

export interface CodeUse {
  code: QuotedCode;
  number: number;
  kind: DiffLineKind;
  /** The function or class the line is in, on the first use there. */
  within: string | null;
}

/** The uses of a name in one file. */
export interface FileUses {
  file: number;
  /** It is a file of tests. */
  test: boolean;
  uses: CodeUse[];
}

/** Everything the hover card says about a name. */
export interface CodeCard {
  definition: Definition;
  quote: QuotedCode[];
  /** The declaration is longer than what is quoted. */
  cut: boolean;
  /** The comment above the declaration. */
  comment: string;
  type: TypeMembers | null;
  /** By file: the one asked from first, tests last. */
  uses: FileUses[];
  /** How many lines use it. `uses` can hold fewer. */
  useCount: number;
}

/** A function in the panel under the file tree. */
export interface OutlinedFunction {
  /** Tells it apart from the others of its file. */
  key: string;
  name: string;
  /** The type it belongs to, where the diff says. */
  owner: string | null;
  access: Access | null;
  /** The line to go to. */
  line: number;
  number: number;
  /** Where its name is declared. Null when only a hunk header names it. */
  declared: WordAt | null;
  /** What the diff does to the line that declares it. */
  kind: DiffLineKind;
  takes: QuotedCode[];
  returns: QuotedCode[];
  /** Lines the pull request adds and deletes in it. */
  additions: number;
  deletions: number;
  /** The stretches of lines that show some of it, as first and last line. */
  stretches: (readonly [first: number, last: number])[];
}

export interface FileOutline {
  package: PackageName | null;
  functions: OutlinedFunction[];
}

/** A match in a line of code. */
export interface FoundInCode {
  line: number;
  column: number;
  length: number;
}

/** A line with matches, as the search across files lists it. */
export interface SearchHit {
  number: number;
  kind: DiffLineKind;
  /** The code around what was found, with the matches in `<mark>`. */
  html: string;
  found: FoundInCode[];
}

export interface SearchedFile {
  file: number;
  matches: number;
  hits: SearchHit[];
}

export interface SearchResults {
  files: SearchedFile[];
  matches: number;
  /** There were more lines than are listed. */
  cut: boolean;
}

/** Every question, with what is asked and what is answered. */
export interface Questions {
  /** Where is this word defined? */
  definition: { ask: WordAt; answer: Definition | null };
  /** What is there to say about this word? */
  card: { ask: WordAt; answer: CodeCard | null };
  /** Which functions does the diff show in this file? */
  outline: { ask: { file: number }; answer: FileOutline };
  /** Which line has this number, in the new file (`R`) or the old one? */
  lineNumbered: { ask: { file: number; side: 'L' | 'R'; number: number }; answer: number | null };
  /** Where in this file is this text? */
  find: { ask: { file: number; search: Search }; answer: FoundInCode[] };
  /** Where in all files is this text? */
  search: { ask: { search: Search }; answer: SearchResults };
}

export type QuestionKind = keyof Questions;
