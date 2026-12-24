import type { CSSProperties } from 'react';
import { parseHunk } from '@/diff/parseDiff';
import { digitsFor, lineRowsHtml } from '@/diff/rowsHtml';
import '@/diff/rows.css';

/** How many lines of the hunk lead up to a comment, as on GitHub. */
const LINES_SHOWN = 4;

interface DiffSnippetProps {
  /** A hunk that ends on the line commented on, as GitHub sends with each comment on the diff. */
  diffHunk: string;
}

/** The last few lines of a hunk, drawn like the diff on the files tab. */
export function DiffSnippet({ diffHunk }: DiffSnippetProps) {
  const hunk = parseHunk(diffHunk);
  if (!hunk) return null;
  const digits = digitsFor([hunk]);
  const rows = lineRowsHtml(hunk.lines, digits, undefined, Math.max(0, hunk.lines.length - LINES_SHOWN));
  return (
    <div
      className="diff-rows"
      style={{ '--digits': digits } as CSSProperties}
      dangerouslySetInnerHTML={{ __html: rows }}
    />
  );
}
