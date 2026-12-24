import { escapeHtml } from './rowsHtml';

/** What stands in the markup of a line of code: a span opening or closing, an entity, or a character. */
const PIECE = /<(?:span class="([^"]*)"|\/span)>|&(?:#?\w+);|[^]/g;

/**
 * The markup of the characters `from` to `to` of a line, cut out of the markup of the whole
 * line. The spans open at either end are opened and closed again, so it stands on its own.
 */
export function sliceMarkup(markup: string, from: number, to: number): string {
  const open: string[] = [];
  let html = '';
  let at = 0;
  for (const [piece] of markup.matchAll(PIECE)) {
    if (piece.startsWith('<')) {
      if (piece === '</span>') open.pop();
      else open.push(piece);
      if (at > from && at < to) html += piece;
      continue;
    }
    if (at === from) html = open.join('');
    if (at >= to) break;
    if (at >= from) html += piece;
    at++;
  }
  return at > from ? html + '</span>'.repeat(html.split('<span').length - html.split('</span').length) : '';
}

/** Whether the character at `column` of a line is part of a comment or a quoted string. */
export function isLiteralAt(markup: string, column: number): boolean {
  const open: { name: string; quoted: boolean }[] = [];
  let at = 0;
  let previous = '';
  for (const { 0: piece, 1: name } of markup.matchAll(PIECE)) {
    if (piece === '</span>') open.pop();
    else if (name !== undefined) open.push({ name, quoted: false });
    else {
      // In JSX the highlighter calls `{title}` a string too. A real one starts with a quote.
      if (previous.startsWith('<span') && open.length > 0)
        open.at(-1)!.quoted = /^(?:["'`]|&quot;|&#x27;)$/.test(piece);
      if (at === column) break;
      at++;
    }
    previous = piece;
  }
  const literal = open.findLast(({ name }) => /^hljs-(?:comment|string|subst)$/.test(name));
  return (
    literal !== undefined && (literal.name === 'hljs-comment' || (literal.name === 'hljs-string' && literal.quoted))
  );
}

/** A stretch of a line's text with the matches in it marked. */
export function markedHtml(text: string, found: readonly RegExpExecArray[], from: number, to: number): string {
  let html = '';
  let at = from;
  for (const match of found) {
    if (match.index >= to) break;
    const end = Math.min(match.index + match[0].length, to);
    html += `${escapeHtml(text.slice(at, match.index))}<mark>${escapeHtml(text.slice(match.index, end))}</mark>`;
    at = end;
  }
  return html + escapeHtml(text.slice(at, to));
}
