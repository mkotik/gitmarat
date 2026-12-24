import type { DiffFile, DiffHunk, DiffLine } from './types';

/*
 * A diff is drawn from markup, not from a component per line: a large pull request is tens of
 * thousands of lines, and one element each is what keeps that fast. A line is
 *
 *   <div class="line add" data-old="   " data-new=" 14">code</div>
 *
 * and CSS (rows.css) draws the two line numbers and the plus or minus from the attributes, so
 * none of them end up in copied code. On the files tab a line also has an id, `L` and its place
 * among all lines of the diff, by which the page finds its row again.
 */

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>]/g, character => ENTITIES[character]);
}

/** How many digits the widest line number of these hunks takes. */
export function digitsFor(hunks: DiffHunk[]): number {
  let highest = 0;
  for (const line of hunks.at(-1)?.lines ?? []) highest = Math.max(highest, line.oldNumber, line.newNumber);
  return String(highest).length;
}

export function hunkHeaderHtml(hunk: DiffHunk): string {
  return `<div class="hunk">${escapeHtml(hunk.header)}</div>`;
}

/**
 * The rows for `lines[start]` up to `lines[end]`. `markup` is the highlighted code of `lines`,
 * one entry a line, when there is any. Numbers are padded to `digits` so the two columns line
 * up in a monospaced font. `firstId` is the number in the id of `lines[0]`. Without it the rows
 * get no ids.
 */
export function lineRowsHtml(
  lines: DiffLine[],
  digits: number,
  markup?: string[],
  start: number = 0,
  end: number = lines.length,
  firstId?: number,
): string {
  const blank = ' '.repeat(digits);
  let html = '';
  for (let at = start; at < end; at++) {
    const line = lines[at];
    const kind = line.kind === 'context' ? '' : ` ${line.kind}`;
    const oldNumber = line.oldNumber ? String(line.oldNumber).padStart(digits) : blank;
    const newNumber = line.newNumber ? String(line.newNumber).padStart(digits) : blank;
    // An empty element is skipped when lines are copied. A break keeps the blank line.
    const code = (markup ? markup[at] : escapeHtml(line.text)) || '<br>';
    const ending = line.noNewline ? '<span class="no-newline" title="No newline at end of file"></span>' : '';
    const id = firstId === undefined ? '' : ` id="L${firstId + at}"`;
    html += `<div${id} class="line${kind}" data-old="${oldNumber}" data-new="${newNumber}">${code}${ending}</div>`;
  }
  return html;
}

/**
 * Wraps a run of rows. The browser lays out and paints a chunk only when it is near the screen
 * (rows.css), so a file of twenty thousand lines costs what its few visible chunks cost. The
 * row count tells it how much room to keep for a chunk it has not drawn yet.
 */
export function rowsChunkHtml(rows: string, rowCount: number): string {
  return `<div class="rows-chunk" style="--rows:${rowCount}">${rows}</div>`;
}

/** What stands in for the lines of a file that has none to show. */
export function emptyFileNoteHtml(file: DiffFile): string {
  const note = file.binary
    ? 'Binary file not shown.'
    : file.status === 'renamed'
      ? 'File renamed without changes.'
      : file.status === 'copied'
        ? 'File copied without changes.'
        : file.status === 'modified'
          ? 'File mode changed.'
          : 'Empty file.';
  return `<div class="diff-note">${note}</div>`;
}
