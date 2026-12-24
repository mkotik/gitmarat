import type { DiffFile, DiffHunk } from './types';

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/** Reads the text of `git diff` into files, hunks and lines. */
export function parseDiff(text: string): DiffFile[] {
  const lines = text.split('\n');
  const files: DiffFile[] = [];
  let at = 0;
  while (at < lines.length) {
    if (!lines[at].startsWith('diff --git ')) {
      at++;
      continue;
    }
    const file = startFile(lines[at++]);
    while (at < lines.length && !lines[at].startsWith('diff --git ') && !lines[at].startsWith('@@ ')) {
      readHeaderLine(file, lines[at++]);
    }
    for (let read = readHunk(lines, at); read; read = readHunk(lines, at)) {
      file.hunks.push(read.hunk);
      file.additions += read.additions;
      file.deletions += read.deletions;
      at = read.next;
    }
    files.push(file);
  }
  return files;
}

/** Reads one hunk on its own, as GitHub sends with a review comment. It may stop short. */
export function parseHunk(text: string): DiffHunk | null {
  return readHunk(text.split('\n'), 0)?.hunk ?? null;
}

interface HunkRead {
  hunk: DiffHunk;
  additions: number;
  deletions: number;
  /** Index of the first line after the hunk. */
  next: number;
}

/**
 * Reads the hunk whose header is at `start`. The header says how many lines follow, and that
 * count ends the hunk, not what the lines look like: a deleted line reading `-- a/file` is
 * `--- a/file` in a diff.
 */
function readHunk(lines: string[], start: number): HunkRead | null {
  const header = start < lines.length ? HUNK_HEADER.exec(lines[start]) : null;
  if (!header) return null;
  let oldNumber = Number(header[1]);
  let newNumber = Number(header[3]);
  let oldLeft = header[2] === undefined ? 1 : Number(header[2]);
  let newLeft = header[4] === undefined ? 1 : Number(header[4]);
  const read: HunkRead = { hunk: { header: lines[start], lines: [] }, additions: 0, deletions: 0, next: start + 1 };
  const hunkLines = read.hunk.lines;

  for (; read.next < lines.length; read.next++) {
    const line = lines[read.next];
    const sign = line[0];
    if (sign === '\\') {
      // "\ No newline at end of file" is about the line before it.
      const last = hunkLines.at(-1);
      if (last) last.noNewline = true;
    } else if (oldLeft === 0 && newLeft === 0) {
      break;
    } else if (sign === '+') {
      hunkLines.push({ kind: 'add', text: line.slice(1), oldNumber: 0, newNumber: newNumber++ });
      newLeft--;
      read.additions++;
    } else if (sign === '-') {
      hunkLines.push({ kind: 'delete', text: line.slice(1), oldNumber: oldNumber++, newNumber: 0 });
      oldLeft--;
      read.deletions++;
    } else if (sign === ' ' || line === '') {
      // Some tools strip the space off an empty context line.
      hunkLines.push({ kind: 'context', text: line.slice(1), oldNumber: oldNumber++, newNumber: newNumber++ });
      oldLeft--;
      newLeft--;
    } else {
      break;
    }
  }
  return read;
}

function startFile(gitLine: string): DiffFile {
  return {
    path: pathFromGitLine(gitLine.slice('diff --git '.length)),
    previousPath: null,
    status: 'modified',
    binary: false,
    additions: 0,
    deletions: 0,
    hunks: [],
  };
}

function readHeaderLine(file: DiffFile, line: string): void {
  if (line.startsWith('new file mode ')) file.status = 'added';
  else if (line.startsWith('deleted file mode ')) file.status = 'deleted';
  else if (line.startsWith('rename from ')) {
    file.status = 'renamed';
    file.previousPath = unquote(line.slice('rename from '.length));
  } else if (line.startsWith('copy from ')) {
    file.status = 'copied';
    file.previousPath = unquote(line.slice('copy from '.length));
  } else if (line.startsWith('rename to ')) file.path = unquote(line.slice('rename to '.length));
  else if (line.startsWith('copy to ')) file.path = unquote(line.slice('copy to '.length));
  else if (line.startsWith('Binary files ') || line === 'GIT binary patch') file.binary = true;
}

/**
 * The path in `a/path b/path`. A file that only moved names both ends again on its `rename`
 * lines, so this needs to be right only when the two are the same.
 */
function pathFromGitLine(names: string): string {
  if (names.startsWith('"')) return unquote(names.slice(0, closingQuote(names) + 1)).slice(2);
  const length = (names.length - ' a/b/'.length) / 2;
  const path = names.slice(2, 2 + length);
  return names.endsWith(` b/${path}`) ? path : names.slice(names.lastIndexOf(' b/') + 3);
}

function closingQuote(text: string): number {
  let at = 1;
  while (at < text.length && text[at] !== '"') at += text[at] === '\\' ? 2 : 1;
  return at;
}

const ESCAPED: Record<string, number> = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, '\\': 92 };
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Git puts a path in quotes when it has unusual characters, with every byte past ASCII in octal. */
function unquote(path: string): string {
  if (!path.startsWith('"')) return path;
  const bytes: number[] = [];
  const end = closingQuote(path);
  for (let at = 1; at < end; at++) {
    if (path[at] !== '\\') {
      bytes.push(...encoder.encode(path[at]));
    } else if (path[at + 1] in ESCAPED) {
      bytes.push(ESCAPED[path[++at]]);
    } else {
      bytes.push(parseInt(path.slice(at + 1, at + 4), 8));
      at += 3;
    }
  }
  return decoder.decode(Uint8Array.from(bytes));
}
