import hljs from 'highlight.js/lib/common';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import protobuf from 'highlight.js/lib/languages/protobuf';
import type { DiffHunk } from './types';

// highlight.js is large. Only the diff worker imports this file, which keeps it out of the page.

// The common bundle lacks these two. To add a language, register its grammar here.
hljs.registerLanguage('dockerfile', dockerfile);
hljs.registerLanguage('protobuf', protobuf);

// File endings highlight.js does not already know as a language name or alias.
const endings: Record<string, string> = {
  htm: 'xml',
  vue: 'xml',
  svelte: 'xml',
  mdx: 'markdown',
  pyi: 'python',
  json5: 'json',
  map: 'json',
  webmanifest: 'json',
  cfg: 'ini',
  bats: 'bash',
};

/** The highlight.js language for a file, going by its name. Unknown endings have none. */
export function languageFor(path: string): string | undefined {
  const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase();
  // Without a dot this is the whole name, which covers Makefile and Dockerfile.
  const ending = name.slice(name.lastIndexOf('.') + 1);
  const language = name.startsWith('dockerfile')
    ? 'dockerfile'
    : name.startsWith('.env')
      ? 'ini'
      : // Not `endings[ending]` alone: a file can end in `.constructor`.
        Object.hasOwn(endings, ending)
        ? endings[ending]
        : ending;
  return hljs.getLanguage(language) ? language : undefined;
}

const tagOrBreak = /<span class="([^"]*)">|<\/span>|\n/g;

/**
 * Highlights lines of code as one text, so comments and strings that span lines stay coloured,
 * and returns the markup of each line. The spans open at a line break are closed there and
 * opened again on the next line.
 */
export function highlightLines(lines: string[], language: string): string[] {
  const markup = hljs.highlight(lines.join('\n'), { language, ignoreIllegals: true }).value;
  const result: string[] = [];
  const open: string[] = [];
  let line = '';
  let at = 0;
  for (const found of markup.matchAll(tagOrBreak)) {
    line += markup.slice(at, found.index);
    at = found.index + found[0].length;
    if (found[0] === '\n') {
      result.push(line + '</span>'.repeat(open.length));
      line = open.join('');
    } else {
      if (found[1] === undefined) open.pop();
      else open.push(found[0]);
      line += found[0];
    }
  }
  result.push(line + markup.slice(at));
  return result;
}

/** Past this a line is minified or generated code, which is slow to highlight and no easier to read for it. */
const LONGEST_LINE_HIGHLIGHTED = 2_000;

/**
 * The markup of each line of a hunk, or undefined when the hunk is left plain. The old file's
 * lines are highlighted as one text and the new file's as another: a deleted line can open a
 * comment that the added lines never close.
 */
export function highlightHunk(hunk: DiffHunk, language: string): string[] | undefined {
  const oldCode: string[] = [];
  const newCode: string[] = [];
  let deletions = false;
  for (const line of hunk.lines) {
    if (line.text.length > LONGEST_LINE_HIGHLIGHTED) return undefined;
    if (line.kind !== 'add') oldCode.push(line.text);
    if (line.kind !== 'delete') newCode.push(line.text);
    deletions ||= line.kind === 'delete';
  }
  const newMarkup = highlightLines(newCode, language);
  const oldMarkup = deletions ? highlightLines(oldCode, language) : [];
  let oldAt = 0;
  let newAt = 0;
  return hunk.lines.map(line => {
    if (line.kind === 'delete') return oldMarkup[oldAt++];
    if (line.kind === 'context') oldAt++;
    return newMarkup[newAt++];
  });
}
