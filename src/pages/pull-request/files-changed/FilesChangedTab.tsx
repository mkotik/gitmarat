import { useQuery } from '@tanstack/react-query';
import { useRef, type CSSProperties } from 'react';
import type { PullRequestRef } from '@/github/types';
import { LoadError } from '../components/LoadError';
import { TabStatus } from '../components/TabStatus';
import { usePendingComments } from '../pendingReviewStore';
import { diffQuery, reviewCommentsQuery } from '../pullRequestQueries';
import { buildThreads } from '../reviewThreads';
import { HoverCard } from './code/HoverCard';
import { useCodePointer } from './code/useCodePointer';
import { useLineButtons } from './comments/useLineButtons';
import { FileDiff } from './diff/FileDiff';
import { useFilesLayout } from './filesLayoutStore';
import { FilesToolbar } from './FilesToolbar';
import { FilesSidebar } from './sidebar/FilesSidebar';
import { useFilesShortcuts } from './useFilesShortcuts';
import { useReadingPosition } from './useReadingPosition';
import { useScrollToPlaceInUrl } from './useScrollToPlaceInUrl';
import './FilesChangedTab.css';

/**
 * Up to this many rows, every file's rows are put in the page in idle moments, so going to one of
 * them is instant. A larger diff draws a file when it is scrolled or gone to, which keeps the page
 * light.
 */
const MOST_ROWS_DRAWN_AHEAD = 60_000;

interface FilesChangedTabProps {
  pullRequestRef: PullRequestRef;
  /** Whether this is the tab on screen. */
  open: boolean;
}

/** The third tab: the sidebar on the left, and each file's diff on the right. */
export function FilesChangedTab({ pullRequestRef, open }: FilesChangedTabProps) {
  const { data: diff, error, refetch } = useQuery(diffQuery(pullRequestRef));
  const { data: reviewComments } = useQuery(reviewCommentsQuery(pullRequestRef));
  const pending = usePendingComments(pullRequestRef);
  const sidebarOpen = useFilesLayout(layout => layout.sidebarOpen);
  const sidebarWidth = useFilesLayout(layout => layout.sidebarWidth);
  const wrap = useFilesLayout(layout => layout.wrap);
  const root = useRef<HTMLDivElement>(null);
  const files = useRef<HTMLDivElement>(null);
  useScrollToPlaceInUrl(diff);
  useReadingPosition(diff, files, open);
  useFilesShortcuts(diff, open);
  useCodePointer(diff, root, pullRequestRef);
  useLineButtons(diff, files);

  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!diff) return <TabStatus>Loading diff</TabStatus>;
  if (diff.files.length === 0) return <TabStatus>No files changed.</TabStatus>;

  let rows = 0;
  for (const file of diff.files) rows += file.rowCount;
  const threads = Map.groupBy(buildThreads(reviewComments ?? []), thread => thread.path);
  const pendingByPath = Map.groupBy(pending, comment => comment.path);

  return (
    // The sidebar and wrapping are `data-` attributes that CSS reads, so switching them redraws no file.
    <div
      ref={root}
      className="files-changed"
      data-sidebar={sidebarOpen ? 'open' : 'closed'}
      data-wrap={wrap ? 'on' : 'off'}
      style={{ '--sidebar-width': `${sidebarWidth}px` } as CSSProperties}
    >
      <FilesToolbar diff={diff} />
      <FilesSidebar diff={diff} />
      <div ref={files} className="file-diffs">
        {diff.files.map(file => (
          <FileDiff
            key={file.anchor}
            diff={diff}
            file={file}
            drawAhead={rows <= MOST_ROWS_DRAWN_AHEAD}
            threads={threads.get(file.path)}
            pending={pendingByPath.get(file.path)}
          />
        ))}
      </div>
      <HoverCard diff={diff} />
    </div>
  );
}
