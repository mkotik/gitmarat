import { useQuery } from '@tanstack/react-query';
import { useRef, type CSSProperties } from 'react';
import { LoadError } from '@/components/LoadError';
import { StatusMessage } from '@/components/StatusMessage';
import { HoverCard } from '@/features/code-navigation/HoverCard';
import { useCodePointer } from '@/features/code-navigation/useCodePointer';
import { useCodeSearch } from '@/features/code-search/codeSearchStore';
import { FindBar } from '@/features/code-search/FindBar';
import { buildThreads } from '@/features/comments/reviewThreads';
import { DiffViewer } from '@/features/diff-viewer/DiffViewer';
import { openDiff, type Diff } from '@/features/diff-viewer/openDiff';
import { usePendingComments } from '@/features/review/pendingReviewStore';
import { diffQuery, reviewCommentsQuery } from '@/github/queries';
import type { PullRequestRef } from '@/github/types';
import { useFilesLayout } from './filesLayoutStore';
import { FilesSidebar } from './FilesSidebar';
import { FilesToolbar } from './FilesToolbar';
import { useFilesShortcuts } from './useFilesShortcuts';
import './FilesChangedTab.css';

interface FilesChangedTabProps {
  pullRequestRef: PullRequestRef;
  /** Whether this is the tab on screen. */
  open: boolean;
}

/** The third tab: the sidebar on the left, and each file's diff on the right. */
export function FilesChangedTab({ pullRequestRef, open }: FilesChangedTabProps) {
  const {
    data: diff,
    error,
    refetch,
    // Opened again only when the text has changed. A `Diff` has a life of its own: it is not to be
    // compared and merged field by field, as answers of GitHub are.
  } = useQuery({ ...diffQuery(pullRequestRef), select: openDiff, structuralSharing: false });
  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!diff) return <StatusMessage>Loading diff</StatusMessage>;
  if (diff.files.length === 0) return <StatusMessage>No files changed.</StatusMessage>;
  return <OpenDiff pullRequestRef={pullRequestRef} diff={diff} open={open} />;
}

interface OpenDiffProps {
  pullRequestRef: PullRequestRef;
  diff: Diff;
  open: boolean;
}

function OpenDiff({ pullRequestRef, diff, open }: OpenDiffProps) {
  const { data: reviewComments } = useQuery(reviewCommentsQuery(pullRequestRef));
  const pending = usePendingComments(pullRequestRef);
  const { sidebarOpen, sidebarWidth, wrap } = useFilesLayout();
  const { findIn, searchOpen } = useCodeSearch();
  const root = useRef<HTMLDivElement>(null);
  useFilesShortcuts(diff, open);
  useCodePointer(diff, root, pullRequestRef);

  return (
    <div
      ref={root}
      className="files-changed"
      data-sidebar={sidebarOpen || searchOpen ? 'open' : 'closed'}
      style={{ '--sidebar-width': `${sidebarWidth}px` } as CSSProperties}
    >
      <FilesSidebar diff={diff} />
      <DiffViewer
        diff={diff}
        threads={Map.groupBy(buildThreads(reviewComments ?? []), thread => thread.path)}
        pending={Map.groupBy(pending, comment => comment.path)}
        wrap={wrap}
        above={<FilesToolbar diff={diff} />}
        renderUnderHeader={path => findIn === path && <FindBar diff={diff} path={path} />}
      />
      <HoverCard diff={diff} />
    </div>
  );
}
