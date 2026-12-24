import { ThreadComments } from '../../components/comment/ThreadComments';
import type { ReviewThread as Thread } from '../../reviewThreads';
import { DiffSnippet } from './DiffSnippet';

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
      <DiffSnippet diffHunk={thread.diffHunk} />
      <ThreadComments thread={thread} />
    </div>
  );
}
