import type { CodeLine } from '@/features/code-index/CodeLine';

/** A stretch of one line of code, as columns of its text. */
export interface Piece {
  line: CodeLine;
  from: number;
  to: number;
}

/**
 * The part of a declaration worth quoting, as places: the line and column it starts at, and the
 * line and column it ends at, which is `Infinity` when it runs to the end of that line.
 */
export type Span = readonly [first: CodeLine, from: number, last: CodeLine, to: number];

/** Where a name is defined. Only `path` is known when the answer is a file, as for an import path. */
export interface Target {
  path: string;
  line?: CodeLine;
  column?: number;
  name?: string;
  span?: Span;
  /** For a Go function: the line and the column just past the bracket that closes what it takes. */
  ends?: readonly [line: CodeLine, column: number];
  /** The name was asked about on the very line that declares it. */
  here: boolean;
  /** A function or a method. */
  callable: boolean;
  /** Worth the comment above it: a function, a type or a field rather than a variable. */
  described: boolean;
}

/** A target that is a line, as every definition gives. */
export type LineTarget = Target & { line: CodeLine; column: number; name: string };

/** A word in a line of code. */
export interface Word {
  line: CodeLine;
  column: number;
  name: string;
}

/** A line that uses a declaration, with the matches of its name on that line. */
export interface Use {
  line: CodeLine;
  found: RegExpExecArray[];
}

/** A declaration as the pieces of its lines to quote. `cut` says it ran past the limit. */
export interface Quote {
  pieces: Piece[];
  cut: boolean;
}

/** `''` is Java's package-private. */
export type Access = 'public' | 'protected' | '' | 'private';

/** A member of a type: the pieces of its lines and, when it was read as a declaration, its home. */
export interface Member {
  pieces: Piece[];
  home?: Target;
}

/** What a type is made of. `whole` says the type closes in the hunk it opens in. */
export interface Makeup {
  members: Member[];
  whole: boolean;
}

/**
 * A function a hunk starts inside of, known from the line Git prints on the hunk header when no
 * line of the diff declares it.
 */
export interface Head {
  name: string;
  /** Of a Go function: the type it is a method on. */
  owner?: string;
  /** The declaration as Git printed it: without its indentation, and cut at 80 characters. */
  text: string;
  /** Where the name starts in `text`. */
  column: number;
  path: string;
  /** The `index` of the first and of the last line of the hunk that are inside the function. */
  inside: readonly [first: number, last: number];
}

/**
 * The class and the function a line of code sits in, as far as its hunk shows them. `head` is
 * the function when only the hunk header names it.
 */
export interface Around {
  type?: string;
  method?: Target;
  head?: Head;
}

/** A function of a file, for an outline. */
export interface OutlineEntry {
  name: string;
  owner?: string;
  /** Null in a language whose functions do not say. */
  access: Access | null;
  /** Its declaration, or what Git printed for it on a hunk header when no line declares it. */
  home: LineTarget | Head;
  /** The stretches of lines that show some of it, as the `index` of the first and the last. */
  stretches: (readonly [first: number, last: number])[];
}

/** The package of a Go file. Without `sure` it is a guess. */
export interface PackageName {
  name: string;
  sure: boolean;
}
