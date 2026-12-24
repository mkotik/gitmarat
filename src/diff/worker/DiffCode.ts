import { highlightHunk, languageFor } from '../highlight';
import { isLiteralAt, markedHtml, sliceMarkup } from '../markup';
import type {
  CodeCard,
  CodeUse,
  Definition,
  FileOutline,
  FileUses,
  FoundInCode,
  OutlinedFunction,
  QuestionKind,
  Questions,
  QuotedCode,
  SearchedFile,
  SearchResults,
  TypeMembers,
  WordAt,
} from '../questions';
import { escapeHtml } from '../rowsHtml';
import { matchesIn, patternFor, type Search } from '../searchPattern';
import { buildIndex, type SymbolIndex } from '../symbols/buildIndex';
import { around, doc, makeup, quote } from '../symbols/describe';
import { lineOfEntry, outline, packageOf } from '../symbols/outline';
import { isGo } from '../symbols/patterns';
import { resolve, resolveModule, uses } from '../symbols/resolve';
import type { OutlineEntry, Piece, Target } from '../symbols/types';
import type { CodeLine, DiffFile, DiffHunk } from '../types';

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

/**
 * The code of one diff, for what the page asks about it: where a name is defined, what uses it,
 * which functions a file has, where a text is. The index of names is built at the first question
 * that needs it.
 */
export class DiffCode {
  private readonly files: DiffFile[];
  private readonly lines: CodeLine[] = [];
  /** Position in `lines` of the first line of each file, and one past the last. */
  private readonly starts: number[] = [];
  /** By the `run` of their lines. */
  private readonly hunks: DiffHunk[] = [];
  private readonly runStarts: number[] = [];
  private readonly fileIndexes: Map<string, number>;
  private symbolIndex: SymbolIndex | undefined;
  /** The coloured lines of the hunks something was quoted from. */
  private readonly markups = new Map<number, string[] | undefined>();

  constructor(files: DiffFile[]) {
    this.files = files;
    this.fileIndexes = new Map(files.map((file, index) => [file.path, index]));
    files.forEach(({ path, hunks }, file) => {
      this.starts.push(this.lines.length);
      for (const hunk of hunks) {
        const run = this.hunks.push(hunk) - 1;
        this.runStarts.push(this.lines.length);
        for (const { kind, text, oldNumber, newNumber } of hunk.lines) {
          this.lines.push({ index: this.lines.length, file, path, kind, number: newNumber || oldNumber, text, run });
        }
      }
    });
    this.starts.push(this.lines.length);
  }

  answer<Kind extends QuestionKind>(kind: Kind, ask: Questions[Kind]['ask']): Questions[Kind]['answer'] {
    const answers: { [Each in QuestionKind]: (ask: Questions[Each]['ask']) => Questions[Each]['answer'] } = {
      definition: word => {
        const target = this.resolve(word);
        return target && this.definitionOf(target);
      },
      card: word => this.card(word),
      outline: ({ file }) => this.outline(file),
      lineNumbered: ({ file, side, number }) => this.lineNumbered(file, side, number),
      find: ({ file, search }) => this.find(file, search),
      search: ({ search }) => this.search(search),
    };
    return answers[kind](ask);
  }

  private get symbols(): SymbolIndex {
    if (!this.symbolIndex) {
      const headings = new Map<number, string>();
      this.hunks.forEach(({ header }, run) => {
        const heading = /^@@ [^@]* @@ ?(.+)$/.exec(header)?.[1];
        if (heading) headings.set(run, heading);
      });
      this.symbolIndex = buildIndex(this.lines, new Set(this.fileIndexes.keys()), headings);
    }
    return this.symbolIndex;
  }

  private resolve({ line: at, column, name, module }: WordAt): Target | null {
    const line = this.lines[at];
    return module ? resolveModule(this.symbols, name, line.path) : resolve(this.symbols, { line, column, name });
  }

  private definitionOf({ path, line, column, name, here }: Target): Definition {
    return {
      file: this.fileIndexes.get(path)!,
      line: line ? { line: line.index, number: line.number, column: column!, name: name! } : null,
      here,
    };
  }

  /** The markup of a line, with the colours it has in the diff. */
  private markupOf(line: CodeLine): string {
    if (!this.markups.has(line.run)) {
      const language = languageFor(line.path);
      this.markups.set(line.run, language ? highlightHunk(this.hunks[line.run], language) : undefined);
    }
    return this.markups.get(line.run)?.[line.index - this.runStarts[line.run]] ?? escapeHtml(line.text);
  }

  private quoted({ line, from, to }: Piece): QuotedCode {
    return { line: line.index, from, html: sliceMarkup(this.markupOf(line), from, to) };
  }

  private card(word: WordAt): CodeCard | null {
    const target = this.resolve(word);
    if (!target) return null;
    const { pieces, cut } = quote(this.symbols, target);
    const { files, count } = this.usesOf(target, this.lines[word.line]);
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
  private usesOf(target: Target, reading: CodeLine): { files: FileUses[]; count: number } {
    const rank = ({ path }: CodeLine): number => (path === reading.path ? 0 : isTest(path) ? 2 : 1);
    const found = uses(this.symbols, target)
      .map(({ line, found }) => {
        // The index compares names only. Which of them sit in comments and strings shows in the colours.
        const markup = this.markupOf(line);
        return { line, found: found.filter(match => !isLiteralAt(markup, match.index)) };
      })
      .filter(use => use.found.length > 0)
      .sort((one, two) => rank(one.line) - rank(two.line) || one.line.index - two.line.index);

    const files: FileUses[] = [];
    let place = '';
    for (const { line, found: matches } of found.slice(0, MOST_USES)) {
      if (files.at(-1)?.file !== line.file) files.push({ file: line.file, test: isTest(line.path), uses: [] });
      const { type, method, head } = around(this.symbols, line);
      const name = method?.name ?? head?.name;
      const within = type && name ? `${type}.${name}` : (name ?? type ?? null);
      const here = `${line.file} ${within}`;
      const markup = this.markupOf(line);
      const from = line.text.length - line.text.trimStart().length;
      const use: CodeUse = {
        code: { line: line.index, from, html: '' },
        number: line.number,
        kind: line.kind,
        within: here === place ? null : within,
      };
      let at = from;
      for (const match of matches) {
        const end = match.index + match[0].length;
        use.code.html += `${sliceMarkup(markup, at, match.index)}<mark>${sliceMarkup(markup, match.index, end)}</mark>`;
        at = end;
      }
      use.code.html += sliceMarkup(markup, at, line.text.length);
      files.at(-1)!.uses.push(use);
      place = here;
    }
    return { files, count: found.length };
  }

  private outline(file: number): FileOutline {
    const { path } = this.files[file];
    return {
      package: isGo(path) ? packageOf(this.symbols, path) : null,
      functions: outline(this.symbols, path).map(entry => this.outlined(entry)),
    };
  }

  private outlined(entry: OutlineEntry): OutlinedFunction {
    const { home, name, stretches } = entry;
    const line = this.lines[lineOfEntry(entry)];
    let additions = 0;
    let deletions = 0;
    const counted = new Set<number>();
    for (const [first, last] of stretches) {
      for (let at = first; at <= last; at++) {
        if (counted.has(at)) continue;
        counted.add(at);
        if (this.lines[at].kind === 'add') additions++;
        else if (this.lines[at].kind === 'delete') deletions++;
      }
    }
    const signature = 'inside' in home ? this.printedSignature(home) : this.signature(home);
    return {
      key: `${line.index} ${name}`,
      name,
      owner: entry.owner ?? null,
      access: entry.access,
      line: line.index,
      number: line.number,
      declared: 'inside' in home ? null : { line: line.index, column: home.column, name },
      kind: 'inside' in home ? 'context' : line.kind,
      ...signature,
      additions,
      deletions,
      stretches,
    };
  }

  /** What a function takes and gives back, going by the line Git printed on a hunk header. */
  private printedSignature(head: Extract<OutlineEntry['home'], { inside: unknown }>): Signature {
    const takes = head.text.slice(head.column + head.name.length).replace(/\s*[{;:]?\s*$/, '');
    return { takes: takes ? [{ line: head.inside[0], from: 0, html: escapeHtml(takes) }] : [], returns: [] };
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
  private trimmed(pieces: Piece[]): QuotedCode[] {
    return pieces.flatMap(({ line, from, to }) => {
      const text = line.text.slice(from, to);
      const start = from + text.length - text.trimStart().length;
      return text.trim() ? [this.quoted({ line, from: start, to: start + text.trim().length })] : [];
    });
  }

  private lineNumbered(file: number, side: 'L' | 'R', number: number): number | null {
    let index = this.starts[file];
    for (const { lines } of this.files[file].hunks) {
      const at = lines.findIndex(line => (side === 'L' ? line.oldNumber : line.newNumber) === number);
      if (at !== -1) return index + at;
      index += lines.length;
    }
    return null;
  }

  private find(file: number, search: Search): FoundInCode[] {
    const pattern = search.text ? patternFor(search) : null;
    const found: FoundInCode[] = [];
    if (!pattern) return found;
    for (let at = this.starts[file]; at < this.starts[file + 1]; at++)
      found.push(...placesOf(this.lines[at], matchesIn(this.lines[at].text, pattern)));
    return found;
  }

  private search(search: Search): SearchResults {
    const results: SearchResults = { files: [], matches: 0, cut: false };
    const pattern = search.text ? patternFor(search) : null;
    if (!pattern) return results;
    let hits = 0;
    for (const line of this.lines) {
      const matches = matchesIn(line.text, pattern);
      if (matches.length === 0) continue;
      if (hits++ === MOST_HITS) {
        results.cut = true;
        break;
      }
      let file: SearchedFile | undefined = results.files.at(-1);
      if (file?.file !== line.file) results.files.push((file = { file: line.file, matches: 0, hits: [] }));
      // Skip the indentation, and most of what comes before a match far along the line.
      const indent = line.text.length - line.text.trimStart().length;
      const first = matches[0].index;
      const from = first - indent > 24 ? first - 16 : Math.min(indent, first);
      const code = markedHtml(line.text, matches, from, Math.min(line.text.length, from + PREVIEW_LENGTH));
      file.hits.push({
        number: line.number,
        kind: line.kind,
        html: from > indent ? `…${code}` : code,
        found: placesOf(line, matches),
      });
      file.matches += matches.length;
      results.matches += matches.length;
    }
    return results;
  }
}

type Signature = Pick<OutlinedFunction, 'takes' | 'returns'>;

/** Whether a file holds tests, by where it is or by its name: `server_test.go`, `card.test.tsx`, `src/test/`. */
function isTest(path: string): boolean {
  return TEST_FOLDER.test(path) || TEST_NAME.test(path);
}

function placesOf(line: CodeLine, matches: RegExpExecArray[]): FoundInCode[] {
  return matches.map(match => ({ line: line.index, column: match.index, length: match[0].length }));
}
