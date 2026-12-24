import { lazy, Suspense } from 'react';
import type { ReviewThread as Thread } from '@/features/comments/reviewThreads';
import { ThreadComments } from '@/features/comments/ThreadComments';

// It brings the diff library along, which the conversation can be read without.
const DiffSnippet = lazy(() => import('./DiffSnippet'));

interface ReviewThreadProps {
  thread: Thread;
}

/** Comments on one line of the diff: the file, the lines leading up to it, and what was said. */
export function ReviewThread({ thread }: ReviewThreadProps) {
  return (
    <div className="review-thread">
      <div className="review-thread-path mono">
        {thread.path}
        {thread.outdated && <span className="label">Outdated</span>}
      </div>
      <Suspense fallback={<div className="diff-snippet-loading" />}>
        <DiffSnippet path={thread.path} diffHunk={thread.diffHunk} />
      </Suspense>
      <ThreadComments thread={thread} />
    </div>
  );
}
