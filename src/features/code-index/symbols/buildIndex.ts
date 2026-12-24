import type { CodeLine, DiffLineKind } from '@/features/code-index/CodeLine';
import { declaresFunction, definedIn, familyOf, isGo } from './patterns';
import { read } from './reader';
import type { Declared, Found } from './reader';
import type { Head, Span } from './types';

/**
 * A definition as the index keeps it, with its places as lines. A place past what the hunk shows
 * is `Infinity`.
 */
export interface Definition extends Declared {
  line: CodeLine;
  /** Where the name starts in its line. */
  column: number;
  span?: Span;
  /** Of a function whose body is known: the `index` of its first and of its last line. */
  inside?: readonly [first: number, last: number];
  /** Of a Go function: the line and the column just past the bracket that closes what it takes. */
  ends?: readonly [line: CodeLine, column: number];
  /** Of a local: the `index` of the first and of the last line that can see it. */
  from?: number;
  to?: number;
}

export type TypeDefinition = Definition & { kind: 'type'; supers: string[] };
export type ScopeDefinition = Definition & { inside: readonly [first: number, last: number] };

/** The braces of a type, from the `index` of the line that opens them to the one that closes them. */
export interface TypeBody {
  name: string;
  path: string;
  from: number;
  to: number;
}

export interface PackageLine {
  name: string;
  line: CodeLine;
}

export interface SymbolIndex {
  /** The lines the index was built from, in page order. */
  lines: CodeLine[];
  /** The paths of the files in the diff. */
  files: ReadonlySet<string>;

  // The rest is internal to the engine.
  names: Map<string, Definition[]>;
  types: TypeDefinition[];
  /** Everything declared in a file, by its path. */
  byFile: Map<string, Definition[]>;
  /** By file. */
  methods: Map<string, Definition[]>;
  /** Functions whose body is known, by file. */
  scopes: Map<string, ScopeDefinition[]>;
  /** The types that have members in the diff. */
  owners: Set<string>;
  bodies: TypeBody[];
  /** The lines a method or a top level name starts on. */
  starts: CodeLine[];
  /** The `package` lines of each Go file. */
  packages: Map<string, PackageLine[]>;
  /** The functions known only from a hunk header, by file. */
  heads: Map<string, Head[]>;
}

// Every type is read with the list of what it extends.
export const isType = (definition: Definition): definition is TypeDefinition => definition.kind === 'type';
const hasBody = (definition: Definition): definition is ScopeDefinition => definition.inside !== undefined;

/**
 * Whether a name read in `path` is a function. Outside the scripts `callable` says less: every
 * name a line pattern finds carries it, a Go type as much as a Go function.
 */
function isFunction(found: Definition | Found, path: string): boolean {
  return found.kind === 'method' || (found.callable === true && familyOf(path) === 'script');
}

const sides: readonly DiffLineKind[] = ['delete', 'add'];
// A line back at the left edge that is code: a closing bracket, or the start of whatever comes
// next. A label is not, and neither is a comment or the inside of a string.
const closer = /^[})\]]/;
const atLeftEdge = /^(?:[})\]]|[A-Za-z_$@](?![\w$]*:\s*(?:\/\/.*)?$))/;

interface NamedFunction {
  name: string;
  owner?: string;
  /** Where the name starts. */
  column: number;
}

/** The function that a line of code standing on its own declares, if it declares one. */
function functionNamedIn(code: string, path: string): NamedFunction | undefined {
  if (!familyOf(path) && !isGo(path)) {
    const defined = definedIn(code);
    if (!defined) return undefined;
    const column = code.indexOf(defined.name);
    return declaresFunction(code, column) ? { name: defined.name, column } : undefined;
  }
  const { tokens, found } = read([code], path);
  const named = found.find(known => isFunction(known, path));
  return named && { name: named.name, owner: named.owner, column: tokens[named.at].c };
}

// `lines` are in page order, each with path, kind, text and the `run` (stretch between
// hunk headers) it belongs to. `files` are the paths of the diff, and
// `headings` maps each run to what Git wrote on the hunk header above it.
export function buildIndex(
  lines: CodeLine[],
  files: ReadonlySet<string>,
  headings: ReadonlyMap<number, string> = new Map(),
): SymbolIndex {
  const names = new Map<string, Definition[]>();
  const types: TypeDefinition[] = [];
  const byFile = new Map<string, Definition[]>();
  const methods = new Map<string, Definition[]>();
  const scopes = new Map<string, ScopeDefinition[]>();
  const owners = new Set<string>();
  const bodies: TypeBody[] = [];
  const starts: CodeLine[] = [];
  const packages = new Map<string, PackageLine[]>();
  const heads = new Map<string, Head[]>();

  function keep(definition: Definition): void {
    const { path } = definition.line;
    const inFile = byFile.get(path);
    if (inFile) inFile.push(definition);
    else byFile.set(path, [definition]);
    if (definition.kind === 'method' || definition.kind === 'global') starts.push(definition.line);
    if (isType(definition)) types.push(definition);
    // Functions whose body is known, by file: `inside` is its first and last line.
    if (hasBody(definition)) {
      const known = scopes.get(path);
      if (known) known.push(definition);
      else scopes.set(path, [definition]);
    }
    if (definition.kind === 'method') {
      const known = methods.get(path);
      if (known) known.push(definition);
      else methods.set(path, [definition]);
    }
    if (definition.owner) owners.add(definition.owner);
    const known = names.get(definition.name);
    if (known) known.push(definition);
    else names.set(definition.name, [definition]);
  }

  // The function a hunk starts inside of, when Git names it on the hunk header. Git names a
  // function of Go or of a script when its declaration starts at the left edge, so the first
  // line back at that edge ends it: with its closing brace, or just before what comes next.
  // Java's methods are indented and Git names the class over them, so there is nothing to read.
  function readHead(rows: CodeLine[], heading: string): void {
    const { path } = rows[0];
    const named = functionNamedIn(heading, path);
    if (!named) return;
    let last = rows.length - 1;
    let shown = false;
    for (const [at, { text }] of rows.entries()) {
      if (!atLeftEdge.test(text)) {
        shown ||= /^\s+\S/.test(text);
        continue;
      }
      last = closer.test(text) ? at : at - 1;
      break;
    }
    // A hunk that starts at the left edge starts after the function Git named.
    if (!shown) return;
    const head: Head = {
      name: named.name,
      owner: named.owner,
      text: heading,
      column: named.column,
      path,
      inside: [rows[0].index, rows[last].index],
    };
    const known = heads.get(path);
    if (known) known.push(head);
    else heads.set(path, [head]);
  }

  function readRun(rows: CodeLine[]): void {
    const { path } = rows[0];
    const long = rows.some(line => line.text.length > 2000);
    const heading = headings.get(rows[0].run);
    if (heading && !long && familyOf(path) !== 'java') readHead(rows, heading);
    // Go with a line too long to read is still matched line by line.
    if (!familyOf(path) && (long || !isGo(path))) {
      for (const line of rows) {
        const defined = definedIn(line.text);
        if (defined)
          keep({ ...defined, kind: 'global', callable: true, line, column: line.text.indexOf(defined.name) });
      }
      return;
    }
    if (long) return;
    for (const skip of sides) {
      if (skip === 'add' && !rows.some(line => line.kind === 'delete')) break;
      const view = rows.filter(line => line.kind !== skip);
      const {
        tokens,
        found,
        bodies: inside,
      } = read(
        view.map(line => line.text),
        path,
      );
      const lineAt = (token: number): number => (token < tokens.length ? view[tokens[token].l].index : Infinity);
      for (const { at, from, to, show, body, ends, ...definition } of found) {
        const line = view[tokens[at].l];
        // The second pass is only for what the patch removes.
        if (skip === 'add' && line.kind !== 'delete') continue;
        // A package is not a name to go to: `server.New` leads to New.
        if (definition.kind === 'package') {
          const known = packages.get(path);
          if (known) known.push({ name: definition.name, line });
          else packages.set(path, [{ name: definition.name, line }]);
          continue;
        }
        // `span` is `show` as places: first line and column, last line and the column it ends
        // at, which is the end of the line when nothing follows.
        let span: Span | undefined;
        if (show) {
          const first = tokens[show[0]];
          const last = tokens[show[1]];
          span = [
            view[first.l],
            first.c,
            view[last.l],
            tokens[show[1] + 1]?.l === last.l ? last.c + last.t.length : Infinity,
          ];
        }
        keep({
          ...definition,
          span,
          line,
          column: tokens[at].c,
          inside: body && [lineAt(body[0]), lineAt(body[1])],
          // `ends` as a place: the line and the column just past the closing bracket.
          ends: ends === undefined ? undefined : [view[tokens[ends].l], tokens[ends].c + 1],
          from: from === undefined ? undefined : lineAt(from),
          to: to === undefined ? undefined : lineAt(to),
        });
      }
      if (skip === 'delete')
        for (const { name, from, to } of inside) bodies.push({ name, path, from: lineAt(from), to: lineAt(to) });
    }
  }

  let run: CodeLine[] = [];
  for (const line of lines) {
    if (run.length && run[0].run !== line.run) {
      readRun(run);
      run = [];
    }
    run.push(line);
  }
  if (run.length) readRun(run);
  return { lines, files, names, types, byFile, methods, scopes, owners, bodies, starts, packages, heads };
}
