import { PatchDiff } from '@pierre/diffs/react';
import { HighlightWorkers } from '@/features/diff-viewer/HighlightWorkers';
import { themes } from '@/features/diff-viewer/theme';
import { lastLinesOf } from './lastLinesOf';

/** How many lines of the hunk lead up to a comment, as on GitHub. */
const LINES_SHOWN = 4;

interface DiffSnippetProps {
  path: string;
  /** A hunk that ends on the line commented on, as GitHub sends with each comment on the diff. */
  diffHunk: string;
}

/** The last few lines of a hunk, drawn like the diff on the files tab. */
export default function DiffSnippet({ path, diffHunk }: DiffSnippetProps) {
  const hunk = lastLinesOf(diffHunk, LINES_SHOWN);
  if (!hunk) return null;
  return (
    <HighlightWorkers>
      <PatchDiff
        className="diff-snippet"
        patch={`--- a/${path}\n+++ b/${path}\n${hunk}\n`}
        options={{
          theme: themes,
          diffStyle: 'unified',
          diffIndicators: 'classic',
          hunkSeparators: 'simple',
          overflow: 'wrap',
          disableFileHeader: true,
          lineHoverHighlight: 'disabled',
        }}
      />
    </HighlightWorkers>
  );
}
