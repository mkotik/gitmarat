import { readGo } from './go';
import { readJava } from './java';
import { baseName, familyOf, isGo } from './patterns';
import type { Words } from './patterns';
import { readScript } from './script';
import { pairUp, tokenize } from './tokenize';
import type { Token } from './tokenize';
import type { Access } from './types';

/**
 * What a definition is: a type, a method, a field, a global (top level of a script, or a name a
 * line pattern found), a local (with the range that can see it), an import or a package.
 */
export type DefinitionKind = 'type' | 'method' | 'field' | 'global' | 'local' | 'import' | 'package';

/** The first and the last token of a stretch. */
export type TokenRange = readonly [first: number, last: number];

/** What a definition says about itself, wherever it stands. Which extras it has depends on its kind. */
export interface Declared {
  name: string;
  kind: DefinitionKind;
  /** Of a member: the type it belongs to. Of a Go function: the type it is a method on. */
  owner?: string;
  /** The type of a field, a variable or a parameter, and what a method returns, when one name says it. */
  type?: string;
  /** Of a method. */
  access?: Access;
  /** What a type extends and implements. Every definition of kind `type` has the list. */
  supers?: string[];
  /** Of an import: the module it names. */
  module?: string;
  /** Of an import: the name it takes from the module, `default`, or `*` for all of it. */
  imported?: string;
  /** A function that is not of kind `method`: a script's function, or a variable given one. */
  callable?: boolean;
  /** Of a name a line pattern found: `false` when only the shape of a block header says so. */
  strong?: boolean;
}

/** A definition as a reader finds it, with its places as tokens. */
export interface Found extends Declared {
  /** The token of the name. */
  at: number;
  /** The part of the declaration worth quoting: the type with the name, a signature. */
  show?: TokenRange;
  /** Of a function: from its name to the brace that ends its body. */
  body?: TokenRange;
  /** Of a Go function: the bracket that closes what it takes. */
  ends?: number;
  /** Of a local: the first and the last token that can see it. */
  from?: number;
  to?: number;
}

export type FoundExtras = Omit<Found, 'at' | 'name' | 'kind'>;

/** The braces of a type, or of an object given a name, by what opened them. */
export interface Body {
  name: string;
  isEnum?: boolean;
  isInterface?: boolean;
  /** A script's interface, type alias, enum or namespace rather than a class. */
  isType?: boolean;
  isObject?: boolean;
}

/** What the readers of the languages share: the tokens of one stretch of code and ways around them. */
export interface Reader {
  texts: readonly string[];
  tokens: Token[];
  match: number[];
  parent: number[];
  found: Found[];
  /** By the token of the opening brace. */
  bodies: Map<number, Body>;
  /** The text of token `i`: none for a string, and `undefined` past either end. */
  text: (i: number) => string | undefined;
  isName: (i: number) => boolean;
  add: (at: number, kind: DefinitionKind, more?: FoundExtras) => void;
  scopeEnd: (i: number) => number;
  ownerOf: (i: number) => string | undefined;
  afterHead: (close: number) => number;
  bodyOf: (i: number, close: number) => TokenRange | undefined;
  bodyEnd: (close: number, i: number) => number;
  lead: (i: number, words: Words) => number;
  lineEnd: (i: number) => number;
  upTo: (i: number) => number;
}

/** One stretch of code as read: its tokens, its definitions, and the braces of its types. */
export interface Reading {
  tokens: Token[];
  found: Found[];
  bodies: { name: string; from: number; to: number }[];
}

function createReader(texts: readonly string[], path: string, script: boolean, go: boolean): Reader {
  const tokens = tokenize(texts, script, go);
  const { match, parent } = pairUp(tokens);
  const found: Found[] = [];
  const bodies = new Map<number, Body>();
  const text = (i: number): string | undefined => (tokens[i]?.k === 's' ? '' : tokens[i]?.t);
  const isName = (i: number): boolean => tokens[i]?.k === 'n';
  const add = (at: number, kind: DefinitionKind, more?: FoundExtras): void => {
    found.push({ at, name: tokens[at].t, kind, ...more });
  };

  // Where a declaration made at `i` stops being visible.
  function scopeEnd(i: number): number {
    let p = parent[i];
    while (p >= 0 && text(p) !== '{') p = parent[p];
    if (p >= 0) return match[p];
    for (let k = i + 1; k < tokens.length; k++) if (text(k) === '}' && match[k] === -1) return k;
    return tokens.length;
  }

  function ownerOf(i: number): string | undefined {
    for (let p = parent[i]; p >= 0; p = parent[p]) {
      const body = bodies.get(p);
      if (body) return body.name;
    }
    return script ? undefined : baseName(path);
  }

  // The token after the head of a function whose parameters close at `close`: past `throws` or
  // a return type.
  function afterHead(close: number): number {
    let k = close + 1;
    if (text(k) === 'throws' || (script && text(k) === ':')) {
      for (k++; k < tokens.length && text(k) !== '=>' && text(k) !== ';'; k++) {
        if (text(k) === '{') {
          if (text(match[k] + 1) !== '{' && text(match[k] + 1) !== '=>') break;
          k = match[k];
        } else if (text(k) === '(' || text(k) === '[') k = match[k];
      }
    }
    return k;
  }

  // The tokens a function is made of, from its name at `i` to the brace that ends its body,
  // when the parameters closing at `close` are followed by a body in braces.
  function bodyOf(i: number, close: number): TokenRange | undefined {
    let k = afterHead(close);
    if (text(k) === '=>' || text(k) === '->') k++;
    return text(k) === '{' ? [i, match[k]] : undefined;
  }

  // The end of a body that follows the closing bracket at `close`, or of the expression there.
  function bodyEnd(close: number, i: number): number {
    let k = afterHead(close);
    if (text(k) === '=>' || text(k) === '->') k++;
    if (text(k) === '{' || text(k) === '(') return match[k];
    const p = parent[i];
    return p >= 0 ? match[p] : scopeEnd(i);
  }

  // The first of the modifiers in front of token `i`.
  function lead(i: number, words: Words): number {
    while (words.has(text(i - 1))) i--;
    return i;
  }

  function lineEnd(i: number): number {
    i = Math.min(i, tokens.length - 1);
    while (i + 1 < tokens.length && tokens[i + 1].l === tokens[i].l) i++;
    return i;
  }

  const upTo = (i: number): number => Math.min(i, tokens.length) - 1;

  return {
    texts,
    tokens,
    match,
    parent,
    found,
    bodies,
    text,
    isName,
    add,
    scopeEnd,
    ownerOf,
    afterHead,
    bodyOf,
    bodyEnd,
    lead,
    lineEnd,
    upTo,
  };
}

// Reads one stretch of code. Each definition has a kind: type, method, field, global (top level
// of a script), local (with the token range that can see it), import or package. `show` is the
// first and last token of the part of the declaration worth quoting: the type with the name, a
// signature.
export function read(texts: readonly string[], path: string): Reading {
  const script = familyOf(path) === 'script';
  const go = isGo(path);
  const reader = createReader(texts, path, script, go);
  if (script) readScript(reader);
  else if (go) readGo(reader);
  else readJava(reader);
  const { tokens, match, found, bodies } = reader;
  return { tokens, found, bodies: [...bodies].map(([from, { name }]) => ({ name, from, to: match[from] })) };
}
