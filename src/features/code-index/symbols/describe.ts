import type { CodeLine } from '@/features/code-index/CodeLine';
import type { Definition, ScopeDefinition, SymbolIndex } from './buildIndex';
import { baseName, familyOf, isGo } from './patterns';
import { targetOf } from './resolve';
import { pairUp, tokenize } from './tokenize';
import type { Token } from './tokenize';
import type { Around, Head, Makeup, Member, Piece, Quote, Target } from './types';

// What hangs at the end of a quoted line and adds nothing: a brace, an arrow, an equals sign, a
// semicolon or a comma.
const hanging = /\s*(?:(?:=>|->|(?<![=!<>])=)\s*\{?|\{|[;,])$/;

// The declaration `resolve` found, as the pieces of its lines to quote, each { line, from, to }:
// `Map<String, Donation> byId`, or a signature over several lines. This is where the type of a
// name is written. `cut` says it ran past `limit` lines.
export function quote(index: SymbolIndex, { line, span }: Pick<Target, 'line' | 'span'>, limit = 10): Quote {
  const pieces: Piece[] = [];
  if (!line) return { pieces, cut: false };
  const [first, from, last, to] = span ?? [line, 0, line, Infinity];
  const end = last.index;
  let i = first.index;
  for (; i <= end && pieces.length < limit; i++) {
    const row = index.lines[i];
    // It is read in the new file or in the old one, never both.
    if (line.kind === 'delete' ? row.kind === 'add' : row.kind === 'delete') continue;
    const text = (row === last ? row.text.slice(0, to) : row.text).trimEnd();
    const start = Math.max(row === first ? from : 0, text.search(/\S/));
    if (start < text.length) pieces.push({ line: row, from: start, to: text.length });
  }
  // A brace, arrow, equals sign or semicolon left hanging at the end adds nothing.
  const tail = pieces.at(-1);
  if (tail) {
    tail.to = tail.from + tail.line.text.slice(tail.from, tail.to).replace(hanging, '').length;
    if (tail.to === tail.from) pieces.pop();
  }
  return { pieces, cut: i <= end };
}

// The comment right above a declaration, without its markers, or ''. Annotations in between are
// stepped over. Only what the hunk shows can be read, so a comment cut off by it comes short.
export function doc(index: SymbolIndex, { line, span }: Pick<Target, 'line' | 'span'>): string {
  if (!line) return '';
  const first = span?.[0] ?? line;
  const other = line.kind === 'delete' ? 'add' : 'delete';
  // `#` opens a comment in the languages read line by line, and a private name in the others.
  const mark = familyOf(line.path) ? /^\s*\/\/+ ?/ : /^\s*(?:\/\/+|#+(?!!)) ?/;
  let i = first.index;
  const above = (): string | undefined => {
    do i--;
    while (index.lines[i]?.run === first.run && index.lines[i].kind === other);
    return index.lines[i]?.run === first.run ? index.lines[i].text : undefined;
  };
  let text = above();
  while (text !== undefined && /^\s*@[\w.]+(?:\(.*\))?\s*$/.test(text)) text = above();
  const rows: string[] = [];
  if (text !== undefined && /\*\/\s*$/.test(text)) {
    for (; text !== undefined && rows.length < 60; text = above()) {
      rows.unshift(text);
      if (text.includes('/*')) break;
    }
    // Code with a comment after it on the same line is not a comment on what follows.
    if (rows[0].includes('/*') && !/^\s*\/\*/.test(rows[0])) return '';
    return rows
      .join('\n')
      .replace(/^[^]*?\/\*+/, '')
      .replace(/\*+\/\s*$/, '')
      .split('\n')
      .map(row => row.replace(/^\s*\* ?/, '').trimEnd())
      .join('\n')
      .trim();
  }
  for (; text !== undefined && mark.test(text) && rows.length < 60; text = above())
    rows.unshift(text.replace(mark, '').trimEnd());
  return rows.join('\n').trim();
}

// What a type is made of, { members, whole }, or null for anything else and for a type the
// patches show nothing of. A member has the `pieces` of its lines to quote and, when it was read
// as a declaration, its `home` as `resolve` would give it. Java and scripts give the fields and
// methods read as the type's own in any hunk of its file. Elsewhere it is the lines between the
// braces after the name, without what a member has in braces of its own, and for Go the methods
// on the type in its folder as well. `whole` says the type closes in the hunk it opens in.
export function makeup(index: SymbolIndex, target: Target): Makeup | null {
  const { line, name: typeName } = target;
  if (!line || typeName === undefined) return null;
  const found = index.names.get(typeName)?.find(known => known.line === line && known.column === target.column);
  const family = familyOf(line.path);
  if (
    !found ||
    (family
      ? found.kind !== 'type'
      : !/\b(?:type|struct|class|interface|enum|trait|union)\s+$/.test(line.text.slice(0, target.column)))
  )
    return null;
  // Of the file as it stands or as it was, like the type itself.
  const beside = (other: CodeLine): boolean =>
    line.kind === 'delete' ? other.kind !== 'add' : other.kind !== 'delete';
  const members: Member[] = [];
  function declared(list: Definition[]): void {
    const seen = new Set<CodeLine>();
    for (const known of list.sort((one, two) => one.line.index - two.line.index || one.column - two.column)) {
      // A member with no part of its own to quote is its whole line, which is shown once.
      if (!known.span && seen.has(known.line)) continue;
      seen.add(known.line);
      members.push({ pieces: quote(index, known, 6).pieces, home: targetOf(known) });
    }
  }
  let whole: boolean;
  if (family) {
    const own: Definition[] = [];
    for (const list of index.names.values()) {
      for (const known of list) {
        if (
          known.owner === typeName &&
          (known.kind === 'field' || known.kind === 'method') &&
          known.line.path === line.path &&
          beside(known.line)
        )
          own.push(known);
      }
    }
    declared(own);
    whole = index.bodies.some(
      body =>
        body.name === typeName &&
        body.path === line.path &&
        body.from >= found.line.index &&
        body.to !== Infinity &&
        index.lines[body.from].run === line.run,
    );
  } else {
    const rows: CodeLine[] = [];
    for (let i = found.line.index; i < index.lines.length && index.lines[i].run === line.run; i++)
      if (beside(index.lines[i])) rows.push(index.lines[i]);
    const tokens = tokenize(
      rows.map(row => row.text),
      false,
      isGo(line.path),
    );
    const { match, parent } = pairUp(tokens);
    const isBrace = (token: Token): boolean => token.k === 'p' && token.t === '{';
    const name = tokens.findIndex(token => token.l === 0 && token.c === target.column);
    // The brace is on the line of the name, or it starts the next line.
    let open = name < 0 ? -1 : tokens.findIndex((token, i) => i > name && token.l === 0 && isBrace(token));
    if (name >= 0 && open < 0)
      open = tokens.findIndex((token, i) => token.l === 1 && tokens[i - 1].l === 0 && isBrace(token));
    whole = open < 0 || match[open] < tokens.length;
    if (open >= 0) {
      const braceOf = (i: number): number => {
        let p = parent[i];
        while (p >= 0 && !isBrace(tokens[p])) p = parent[p];
        return p;
      };
      let last = tokens[open].l;
      for (let i = open + 1; i < Math.min(match[open], tokens.length); i++) {
        const { l, t, k } = tokens[i];
        if (l === last) continue;
        last = l;
        // Not the inside of a member, and not the line that only closes one.
        if (braceOf(i) !== open || (k === 'p' && /^[)\]}]$/.test(t))) continue;
        const from = rows[l].text.search(/\S/);
        const to = from + rows[l].text.slice(from).trimEnd().replace(hanging, '').length;
        // A brace on a line of its own leaves nothing.
        if (to > from) members.push({ pieces: [{ line: rows[l], from, to }] });
      }
    }
    if (isGo(line.path)) {
      const folder = (path: string): string => path.slice(0, path.lastIndexOf('/') + 1);
      const methods: Definition[] = [];
      for (const [path, list] of index.methods) {
        if (isGo(path) && folder(path) === folder(line.path))
          methods.push(...list.filter(known => known.owner === typeName && beside(known.line)));
      }
      declared(methods);
    }
  }
  return members.length ? { members, whole } : null;
}

// Whether a line of code is inside a function whose body is known. A body the hunk cuts off is
// only known to run to the end of that hunk. A line a patch adds is not inside a function it
// removes, nor the other way round.
export function holds(found: ScopeDefinition, line: CodeLine): boolean {
  const [from, to] = found.inside;
  const here = line.index;
  if (found.line.path !== line.path || from > here || to < here) return false;
  if (to === Infinity && found.line.run !== line.run) return false;
  return !(
    (found.line.kind === 'delete' && line.kind === 'add') ||
    (found.line.kind === 'add' && line.kind === 'delete')
  );
}

// The function a hunk header names over a line, when the line is inside it.
export function headOver(index: SymbolIndex, line: CodeLine): Head | undefined {
  return index.heads.get(line.path)?.find(head => head.inside[0] <= line.index && line.index <= head.inside[1]);
}

// What a line of code sits in: the class (`type`, a name) and the function (`method`, as
// `resolve` would give it), as far as the hunk shows them. A function whose first line is above
// the hunk is the `head`, when Git names it on the hunk header.
export function around(index: SymbolIndex, line: CodeLine): Around {
  const here = line.index;
  let method: ScopeDefinition | undefined;
  for (const found of index.scopes.get(line.path) ?? []) {
    if (holds(found, line) && (!method || found.inside[0] >= method.inside[0])) method = found;
  }
  const types = index.bodies.filter(body => body.path === line.path && body.from <= here && here <= body.to);
  const head = method ? undefined : headOver(index, line);
  return {
    type:
      method?.owner ??
      head?.owner ??
      types.at(-1)?.name ??
      (familyOf(line.path) === 'java' ? baseName(line.path) : undefined),
    method: method && targetOf(method),
    head,
  };
}
