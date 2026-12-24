import type { FileDiffMetadata } from '@pierre/diffs';
import type { CodeLine } from './CodeLine';
import { matchesIn, patternFor, type Search } from './searchPattern';
import { buildIndex, type SymbolIndex } from './symbols/buildIndex';
import { around, doc, makeup, quote } from './symbols/describe';
import { lineOfEntry, outline, packageOf } from './symbols/outline';
import { familyOf, isGo } from './symbols/patterns';
import { resolve, resolveModule, uses } from './symbols/resolve';
import { tokenize } from './symbols/tokenize';
import type { OutlineEntry, Piece, Target } from './symbols/types';
import type {
  Definition,
  FileOutline,
  FileUses,
  LinePlace,
  Match,
  NameCard,
  OutlinedFunction,
  QuotedText,
  SearchedFile,
  SearchResults,
  Side,
  TextRange,
  TypeMembers,
  WordPlace,
} from './types';

const MOST_USES = 60;
const MOST_MEMBERS = 40;
const MOST_HITS = 1_000;
/** How much of a line a search result shows. */
const PREVIEW_LENGTH = 200;

const TEST_FOLDER = /(?:^|\/)(?:tests?|__tests__|specs?|e2e)\//i;
const TEST_NAME =
  /(?:_test\.\w+|[._-](?:test|spec)\.\w+|(?:Tests?|IT|Spec)\.(?:java|kt|scala|groovy|cs)|(?:^|\/)test_[^/]+\.py)$/;

/** What Java says around a name that the heading over the row already says, or that is not worth the room. */
const JAVA_MODIFIERS =
  /^(?:(?:public|protected|private|static|final|abstract|synchronized|native|default|strictfp)\s+)*/;

/** Files in which `#` opens a comment. */
const HASH_COMMENTS = /\.(?:py|rb|sh|bash|zsh|ya?ml|toml|pl|r|tf|exs?|cfg|ini)$|(?:^|\/)(?:Makefile|Dockerfile)/i;

/**
 * The code of one diff, for what the page asks about it: where a name is defined, what uses it,
 * which functions a file has, where a text is. It runs in a worker (`openCodeIndex.ts`). The
 * index of names is built at the first question that needs it.
 */
export class CodeIndex {
  private readonly lines: CodeLine[] = [];
  /** The lines of each file, as positions in `lines`: the first, and one past the last. */
  private readonly files = new Map<string, TextRange>();
  /** The position in `lines` of a line, by its place. */
  private readonly positions = new Map<string, number>();
  /** What Git wrote after `@@ ... @@`, by the `run` of the lines under it. */
  private readonly headings = new Map<number, string>();
  /** The first line of each hunk, by `run`, and one past the last. */
  private readonly runStarts: number[] = [];
  private symbolIndex: SymbolIndex | undefined;
  /** Where the names in a hunk are that are not in a comment or a string. */
  private readonly names = new Map<string, Set<string>>();

  constructor(files: FileDiffMetadata[]) {
    for (const file of files) {
      const start = this.lines.length;
      for (const hunk of file.hunks) this.readHunk(file, hunk);
      this.files.set(file.name, [start, this.lines.length]);
    }
    this.runStarts.push(this.lines.length);
  }

  private readHunk(
    { name: path, additionLines, deletionLines }: FileDiffMetadata,
    hunk: FileDiffMetadata['hunks'][number],
  ): void {
    const run = this.runStarts.push(this.lines.length) - 1;
    if (hunk.hunkContext) this.headings.set(run, hunk.hunkContext);
    const newNumber = (index: number): number => hunk.additionStart + index - hunk.additionLineIndex;
    const oldNumber = (index: number): number => hunk.deletionStart + index - hunk.deletionLineIndex;
    const add = (line: Pick<CodeLine, 'kind' | 'number' | 'oldNumber' | 'text'>): void => {
      const index = this.lines.length;
      const { kind, number, oldNumber: old = number } = line;
      this.lines.push({ index, path, run, ...line, text: line.text.replace(/\r?\n$/, '') });
      if (kind !== 'delete') this.positions.set(keyOf({ path, side: 'additions', line: number }), index);
      if (kind !== 'add') this.positions.set(keyOf({ path, side: 'deletions', line: old }), index);
    };
    for (const part of hunk.hunkContent) {
      const { additionLineIndex: added, deletionLineIndex: deleted } = part;
      if (part.type === 'context') {
        for (let at = 0; at < part.lines; at++) {
          const text = additionLines[added + at];
          add({ kind: 'context', number: newNumber(added + at), oldNumber: oldNumber(deleted + at), text });
        }
        continue;
      }
      for (let at = 0; at < part.deletions; at++)
        add({ kind: 'delete', number: oldNumber(deleted + at), text: deletionLines[deleted + at] });
      for (let at = 0; at < part.additions; at++)
        add({ kind: 'add', number: newNumber(added + at), text: additionLines[added + at] });
    }
  }

  private get symbols(): SymbolIndex {
    this.symbolIndex ??= buildIndex(this.lines, new Set(this.files.keys()), this.headings);
    return this.symbolIndex;
  }

  /** The line at a place. Undefined for one the diff does not show. */
  private lineAt(place: LinePlace): CodeLine | undefined {
    return this.lines[this.positions.get(keyOf(place)) ?? -1];
  }

  private resolve(word: WordPlace): Target | null {
    const line = this.lineAt(word);
    if (!line) return null;
    const { column, name } = word;
    if (word.module) return resolveModule(this.symbols, name, line.path);
    return this.isName(line, column) ? resolve(this.symbols, { line, column, name }) : null;
  }

  /** Whether what starts at a column is a name in the code, and not a word in a comment or a string. */
  private isName(line: CodeLine, column: number): boolean {
    const { path, run, kind } = line;
    // A hunk is read as the old file has it or as the new one does, never both at once.
    const other = kind === 'delete' ? 'add' : 'delete';
    const key = `${run} ${other}`;
    let names = this.names.get(key);
    if (!names) {
      const lines = this.lines.slice(this.runStarts[run], this.runStarts[run + 1]).filter(each => each.kind !== other);
      const texts = HASH_COMMENTS.test(path)
        ? lines.map(({ text }) => text.replace(/(^|\s)#.*$/, '$1'))
        : lines.map(({ text }) => text);
      const tokens = tokenize(texts, familyOf(path) === 'script', isGo(path));
      names = new Set(tokens.filter(({ k }) => k === 'n').map(({ l, c }) => `${lines[l].index} ${c}`));
      this.names.set(key, names);
    }
    return names.has(`${line.index} ${column}`);
  }

  private definitionOf({ path, line, column, name, here }: Target): Definition {
    return { path, word: line ? { ...placeOf(line), column: column!, name: name! } : null, here };
  }

  private quoted({ line, from, to }: Piece): QuotedText {
    return { ...placeOf(line), from, text: line.text.slice(from, to) };
  }

  /** Where is this word defined? */
  definition(word: WordPlace): Definition | null {
    const target = this.resolve(word);
    return target && this.definitionOf(target);
  }

  /** What is there to say about this word? */
  card(word: WordPlace): NameCard | null {
    const target = this.resolve(word);
    if (!target) return null;
    const { pieces, cut } = quote(this.symbols, target);
    const { files, count } = this.usesOf(target, word.path);
    return {
      definition: this.definitionOf(target),
      quote: pieces.map(piece => this.quoted(piece)),
      cut,
      comment: target.described ? doc(this.symbols, target) : '',
      type: this.typeOf(target, pieces),
      uses: files,
      useCount: count,
    };
  }

  /** What the type asked about is made of. For a variable or a field, what its type is made of. */
  private typeOf(target: Target, pieces: Piece[]): TypeMembers | null {
    let of: string | null = null;
    let made = makeup(this.symbols, target);
    if (!made && target.line && !target.callable) {
      const words = pieces.flatMap(({ line, from, to }) =>
        Array.from(line.text.slice(from, to).matchAll(/[A-Za-z_$][\w$]*/g), ({ 0: name, index }) => ({
          line,
          name,
          column: from + index,
        })),
      );
      // The first type named in the declaration that the diff shows something of: `Config` in `cfg *Config`.
      for (const word of words.slice(0, 12)) {
        if (word.name === target.name) continue;
        const type = resolve(this.symbols, word);
        if (type?.line && type.line !== target.line) made = makeup(this.symbols, type);
        if (made) {
          of = word.name;
          break;
        }
      }
    }
    return (
      made && {
        of,
        members: made.members.slice(0, MOST_MEMBERS).map(({ pieces }) => pieces.map(piece => this.quoted(piece))),
        more: Math.max(0, made.members.length - MOST_MEMBERS),
        whole: made.whole,
      }
    );
  }

  /** The lines that use a declaration: those of the file being read first, those of tests last. */
  private usesOf(target: Target, reading: string): { files: FileUses[]; count: number } {
    const rank = ({ path }: CodeLine): number => (path === reading ? 0 : isTest(path) ? 2 : 1);
    const found = uses(this.symbols, target)
      // The symbols compare names only. Words in comments and strings are left out here.
      .map(({ line, found }) => ({ line, found: found.filter(match => this.isName(line, match.index)) }))
      .filter(use => use.found.length > 0)
      .sort((one, two) => rank(one.line) - rank(two.line) || one.line.index - two.line.index);

    const files: FileUses[] = [];
    let place = '';
    for (const { line, found: matches } of found.slice(0, MOST_USES)) {
      const { path, kind, text } = line;
      if (files.at(-1)?.path !== path) files.push({ path, test: isTest(path), uses: [] });
      const { type, method, head } = around(this.symbols, line);
      const name = method?.name ?? head?.name;
      const within = type && name ? `${type}.${name}` : (name ?? type ?? null);
      const here = `${path} ${within}`;
      const code = quotedWithMarks(line, matches, text.length - text.trimStart().length, text.length);
      files.at(-1)!.uses.push({ code, kind, within: here === place ? null : within });
      place = here;
    }
    return { files, count: found.length };
  }

  /** Which functions does the diff show in this file? */
  outline(path: string): FileOutline {
    return {
      package: isGo(path) ? packageOf(this.symbols, path) : null,
      functions: outline(this.symbols, path).map(entry => this.outlined(entry)),
    };
  }

  private outlined(entry: OutlineEntry): OutlinedFunction {
    const { home, name, stretches } = entry;
    const line = this.lines[lineOfEntry(entry)];
    const shown = new Set<CodeLine>();
    for (const [first, last] of stretches) for (let at = first; at <= last; at++) shown.add(this.lines[at]);
    let additions = 0;
    let deletions = 0;
    for (const { kind } of shown) {
      if (kind === 'add') additions++;
      else if (kind === 'delete') deletions++;
    }
    const signature = 'inside' in home ? this.printedSignature(home) : this.signature(home);
    return {
      key: `${line.index} ${name}`,
      name,
      owner: entry.owner ?? null,
      access: entry.access,
      place: placeOf(line),
      declared: 'inside' in home ? null : { ...placeOf(line), column: home.column, name },
      kind: 'inside' in home ? 'context' : line.kind,
      ...signature,
      additions,
      deletions,
      stretches: stretches.map(([first, last]) => numbersOf(this.lines.slice(first, last + 1))),
    };
  }

  /** What a function takes and gives back, going by the line Git printed on a hunk header. */
  private printedSignature(head: Extract<OutlineEntry['home'], { inside: unknown }>): Signature {
    const takes = head.text.slice(head.column + head.name.length).replace(/\s*[{;:]?\s*$/, '');
    const place = placeOf(this.lines[head.inside[0]]);
    return { takes: takes ? [{ ...place, from: 0, text: takes }] : [], returns: [] };
  }

  /** What a function takes and gives back, as pieces of the lines that declare it. */
  private signature(home: Exclude<OutlineEntry['home'], { inside: unknown }>): Signature {
    const { line, column, name, ends, path } = home;
    const { pieces } = quote(this.symbols, home, 40);
    const at = pieces.findIndex(piece => piece.line === line && piece.from <= column && column < piece.to);
    if (at === -1) return { takes: [], returns: [] };
    let returns: Piece[] = [];
    let takes = [{ ...pieces[at], from: column + name.length }, ...pieces.slice(at + 1)];
    if (isGo(path)) {
      // What a Go function gives back is written after what it takes.
      const last = ends ? takes.findIndex(piece => piece.line === ends[0]) : -1;
      if (last !== -1) {
        const cut = ends![1];
        returns = [{ ...takes[last], from: Math.max(takes[last].from, cut) }, ...takes.slice(last + 1)];
        takes = [...takes.slice(0, last), { ...takes[last], to: Math.min(takes[last].to, cut) }];
      }
    } else if (path.endsWith('.java')) {
      returns = [...pieces.slice(0, at), { ...pieces[at], to: column }];
      const [first] = returns;
      const modifiers = JAVA_MODIFIERS.exec(first.line.text.slice(first.from, first.to))![0];
      returns[0] = { ...first, from: first.from + modifiers.length };
    }
    return { takes: this.trimmed(takes), returns: this.trimmed(returns) };
  }

  /** Pieces without the blanks at either end, and without those that are only blank. */
  private trimmed(pieces: Piece[]): QuotedText[] {
    return pieces.flatMap(({ line, from, to }) => {
      const text = line.text.slice(from, to);
      const start = from + text.length - text.trimStart().length;
      return text.trim() ? [this.quoted({ line, from: start, to: start + text.trim().length })] : [];
    });
  }

  /** Where in this file is this text? */
  find(path: string, search: Search): Match[] {
    const pattern = search.text ? patternFor(search) : null;
    if (!pattern) return [];
    return this.lines.slice(...this.files.get(path)!).flatMap(line => matchesOn(line, matchesIn(line.text, pattern)));
  }

  /** Where in all files is this text? */
  search(search: Search): SearchResults {
    const results: SearchResults = { files: [], matchCount: 0, cut: false };
    const pattern = search.text ? patternFor(search) : null;
    if (!pattern) return results;
    let hits = 0;
    for (const line of this.lines) {
      const { path, kind, text } = line;
      const found = matchesIn(text, pattern);
      if (found.length === 0) continue;
      if (hits++ === MOST_HITS) {
        results.cut = true;
        break;
      }
      let file: SearchedFile | undefined = results.files.at(-1);
      if (file?.path !== path) results.files.push((file = { path, matchCount: 0, hits: [] }));
      // Skip the indentation, and most of what comes before a match far along the line.
      const indent = text.length - text.trimStart().length;
      const first = found[0].index;
      const from = first - indent > 24 ? first - 16 : Math.min(indent, first);
      const code = quotedWithMarks(line, found, from, Math.min(text.length, from + PREVIEW_LENGTH));
      file.hits.push({ code, kind, matches: matchesOn(line, found) });
      file.matchCount += found.length;
      results.matchCount += found.length;
    }
    return results;
  }
}

type Signature = Pick<OutlinedFunction, 'takes' | 'returns'>;

function keyOf({ path, side, line }: LinePlace): string {
  return `${path}\0${side}${line}`;
}

function placeOf({ path, kind, number }: CodeLine): LinePlace {
  return { path, side: kind === 'delete' ? 'deletions' : 'additions', line: number };
}

/** The line numbers that lines standing together span on each side. */
function numbersOf(lines: CodeLine[]): Partial<Record<Side, TextRange>> {
  const added = lines.filter(({ kind }) => kind !== 'delete').map(({ number }) => number);
  const deleted = lines.filter(({ kind }) => kind !== 'add').map(({ number, oldNumber = number }) => oldNumber);
  return {
    additions: added.length > 0 ? [added[0], added.at(-1)!] : undefined,
    deletions: deleted.length > 0 ? [deleted[0], deleted.at(-1)!] : undefined,
  };
}

/** Whether a file holds tests, by where it is or by its name: `server_test.go`, `card.test.tsx`, `src/test/`. */
function isTest(path: string): boolean {
  return TEST_FOLDER.test(path) || TEST_NAME.test(path);
}

function matchesOn(line: CodeLine, found: RegExpExecArray[]): Match[] {
  return found.map(match => ({ ...placeOf(line), column: match.index, length: match[0].length }));
}

/** The text of a line between two columns, with what was found there marked. */
function quotedWithMarks(line: CodeLine, found: RegExpExecArray[], from: number, to: number): QuotedText {
  const marks = found
    .filter(match => match.index < to)
    .map((match): TextRange => [match.index - from, Math.min(match.index + match[0].length, to) - from]);
  return { ...placeOf(line), from, text: line.text.slice(from, to), marks };
}
