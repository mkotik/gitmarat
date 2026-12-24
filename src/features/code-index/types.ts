import type { DiffLineKind } from './CodeLine';
import type { Access, PackageName } from './symbols/types';

/** Which version of a file a line number is of. A line in both goes by its number in the new one. */
export type Side = 'additions' | 'deletions';

/** A line of the diff. */
export interface LinePlace {
  path: string;
  side: Side;
  line: number;
}

/** A word in a line of the diff. */
export interface WordPlace extends LinePlace {
  column: number;
  name: string;
  /** The word is the path in quotes of an import: `'./card'`. */
  module?: boolean;
}

/** Where a name is defined. */
export interface Definition {
  path: string;
  /** The name where it is declared, or null when only the file is known, as for an import path. */
  word: WordPlace | null;
  /** The word asked about is the one that declares the name. */
  here: boolean;
}

/** Where a stretch of a text starts and ends. */
export type TextRange = readonly [start: number, end: number];

/** A stretch of a line of the diff to show somewhere else. */
export interface QuotedText extends LinePlace {
  /** The column it starts at. */
  from: number;
  text: string;
  /** Stretches of `text` to mark. */
  marks?: TextRange[];
}

/** What a type is made of, a member to a row. */
export interface TypeMembers {
  /** Set when these are the members of the type of the variable asked about, not of the name itself. */
  of: string | null;
  members: QuotedText[][];
  /** How many more there are. */
  more: number;
  /** The type closes in the hunk it opens in, so this is all of it. */
  whole: boolean;
}

export interface CodeUse {
  code: QuotedText;
  kind: DiffLineKind;
  /** The function or class the line is in, on the first use there. */
  within: string | null;
}

/** The uses of a name in one file. */
export interface FileUses {
  path: string;
  /** It is a file of tests. */
  test: boolean;
  uses: CodeUse[];
}

/** Everything the hover card says about a name. */
export interface NameCard {
  definition: Definition;
  quote: QuotedText[];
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

/** A function in the functions panel. */
export interface OutlinedFunction {
  /** Tells it apart from the others of its file. */
  key: string;
  name: string;
  /** The type it belongs to, where the diff says. */
  owner: string | null;
  access: Access | null;
  /** The line to go to. */
  place: LinePlace;
  /** Where its name is declared. Null when only a hunk header names it. */
  declared: WordPlace | null;
  /** What the diff does to the line that declares it. */
  kind: DiffLineKind;
  takes: QuotedText[];
  returns: QuotedText[];
  /** Lines the pull request adds and deletes in it. */
  additions: number;
  deletions: number;
  /** The line numbers it spans on each side, for every stretch of it the diff shows. */
  stretches: Partial<Record<Side, TextRange>>[];
}

export interface FileOutline {
  package: PackageName | null;
  functions: OutlinedFunction[];
}

/** A stretch of a line that a search found. */
export interface Match extends LinePlace {
  column: number;
  length: number;
}

/** A line with matches, as the search across files lists it. */
export interface SearchHit {
  /** The code around what was found, with the matches marked. */
  code: QuotedText;
  kind: DiffLineKind;
  matches: Match[];
}

export interface SearchedFile {
  path: string;
  matchCount: number;
  hits: SearchHit[];
}

export interface SearchResults {
  files: SearchedFile[];
  matchCount: number;
  /** There were more lines than are listed. */
  cut: boolean;
}
