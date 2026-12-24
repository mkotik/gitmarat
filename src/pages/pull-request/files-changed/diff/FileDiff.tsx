import type { Diff } from '@/diff/openDiff';
import type { DiffFileSummary } from '@/diff/types';
import type { PendingComment } from '../../pendingReviewStore';
import type { ReviewThread } from '../../reviewThreads';
import { useFilesView } from '../filesViewStore';
import { FileDiffHeader } from './FileDiffHeader';
import { FileRows } from './FileRows';
import './FileDiff.css';

interface FileDiffProps {
  diff: Diff;
  file: DiffFileSummary;
  drawAhead: boolean;
  threads: ReviewThread[] | undefined;
  pending: PendingComment[] | undefined;
}

/**
 * One file: its header, and under it the rows of its diff. It redraws when the file collapses, or
 * when its rows or its comments change, and for nothing else.
 */
export function FileDiff({ diff, file, drawAhead, threads, pending }: FileDiffProps) {
  const collapsed = useFilesView(diff, view => view.collapsed.has(file.index));
  return (
    <section id={file.anchor} className="file-diff" data-file={file.index} data-collapsed={collapsed || undefined}>
      <FileDiffHeader diff={diff} file={file} collapsed={collapsed} />
      <FileRows
        diff={diff}
        file={file}
        collapsed={collapsed}
        drawAhead={drawAhead}
        threads={threads}
        pending={pending}
      />
    </section>
  );
}
