import type { CommentedLines } from '../../pullRequestWrites';
import { lineOf, numberOf, rowOf } from '../code/rows';

/**
 * The rows from one to another, either way round, as far as they are in one hunk: GitHub takes no
 * comment that runs across a gap. The gap shows in the numbers, which skip there.
 */
export function rowsBetween(from: HTMLElement, to: HTMLElement): HTMLElement[] {
  const step = lineOf(to) < lineOf(from) ? -1 : 1;
  const rows = [from];
  let { old: oldNumber, new: newNumber } = from.dataset;
  for (let line = lineOf(from); line !== lineOf(to);) {
    const row = rowOf((line += step))!;
    const { old: nextOld, new: nextNew } = row.dataset;
    if (skips(oldNumber, nextOld) || skips(newNumber, nextNew)) break;
    if (nextOld?.trim()) oldNumber = nextOld;
    if (nextNew?.trim()) newNumber = nextNew;
    rows.push(row);
  }
  return step === 1 ? rows : rows.reverse();
}

/** Whether two line numbers, where both are there, are more than one apart. */
function skips(one: string | undefined, two: string | undefined): boolean {
  return Boolean(one?.trim() && two?.trim()) && Math.abs(Number(one) - Number(two)) > 1;
}

/** Rows as GitHub wants to hear of them. */
export function linesOf(rows: HTMLElement[]): CommentedLines {
  const end = numberOf(rows.at(-1)!);
  if (rows.length === 1) return end;
  const start = numberOf(rows[0]);
  return { ...end, start_line: start.line, start_side: start.side };
}

/** The code of the new file on some lines, for a suggestion to start from. */
export function codeOfLines(anchor: string, { line, start_line: start = line }: CommentedLines): string {
  const code: string[] = [];
  for (const row of document.getElementById(anchor)!.querySelectorAll<HTMLElement>('.line:not(.delete)')) {
    const number = Number(row.dataset.new);
    if (number >= start && number <= line) code.push(row.textContent);
  }
  return code.join('\n');
}
