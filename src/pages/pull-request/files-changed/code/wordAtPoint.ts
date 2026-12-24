import type { WordAt } from '@/diff/questions';
import { lineOf } from './rows';

/** A name in the code on the page: where it is on screen, and where it is in the diff. */
export interface PointedWord {
  range: Range;
  word: WordAt;
}

const IMPORT_BEFORE = /(?:\bfrom|\bimport|\b(?:import|require)\()\s*$/;

/** The code an element shows: a row of the diff, or a stretch of a line quoted somewhere else. */
function codeAround(node: Node): { element: HTMLElement; line: number; from: number } | null {
  const element = node.parentElement?.closest<HTMLElement>('.file-diff .line, code.quoted');
  if (!element) return null;
  return element.matches('code')
    ? { element, line: Number(element.dataset.line), from: Number(element.dataset.from) }
    : { element, line: lineOf(element), from: 0 };
}

/**
 * Whether a piece of code is part of a comment or a quoted string. In JSX the highlighter also
 * calls `{title}` a string, so a string has to start with a quote.
 */
function inLiteral(node: Node): boolean {
  const literal = node.parentElement?.closest('.hljs-comment, .hljs-string, .hljs-subst');
  if (!literal) return false;
  return literal.matches('.hljs-comment') || (literal.matches('.hljs-string') && /^["'`]/.test(literal.textContent));
}

/** The name or import path at a point of the window, when that is a name in a line of code. */
export function wordAtPoint(x: number, y: number): PointedWord | null {
  const caret = document.caretPositionFromPoint?.(x, y);
  const fallback = caret ? null : document.caretRangeFromPoint?.(x, y);
  const node = caret ? caret.offsetNode : fallback?.startContainer;
  if (!(node instanceof Text)) return null;
  const code = codeAround(node);
  if (!code) return null;

  let start = caret ? caret.offset : fallback!.startOffset;
  let end = start;
  const before = new Range();
  before.setStart(code.element, 0);
  // Words in comments and strings mean nothing, except the file named in an import.
  const module = inLiteral(node);
  if (module) {
    before.setEnd(node, 0);
    if (!/^(["']).+\1$/.test(node.data) || !IMPORT_BEFORE.test(before.toString())) return null;
    start = 1;
    end = node.data.length - 1;
  } else {
    while (start > 0 && /[\w$]/.test(node.data[start - 1])) start--;
    while (end < node.data.length && /[\w$]/.test(node.data[end])) end++;
    if (start === end || /\d/.test(node.data[start])) return null;
  }
  const range = new Range();
  range.setStart(node, start);
  range.setEnd(node, end);
  // The caret goes to the nearest character, so the pointer may be beside the word, not on it.
  const onWord = Array.from(range.getClientRects()).some(
    box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
  );
  if (!onWord) return null;
  before.setEnd(node, start);
  const column = code.from + before.toString().length;
  return { range, word: { line: code.line, column, name: range.toString(), module: module || undefined } };
}
