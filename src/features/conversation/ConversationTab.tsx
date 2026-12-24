import { useQuery } from '@tanstack/react-query';
import { LoadError } from '@/components/LoadError';
import { StatusMessage } from '@/components/StatusMessage';
import { CommentComposer } from '@/features/comments/CommentComposer';
import { ConversationSidebar } from '@/features/conversation/sidebar/ConversationSidebar';
import { Timeline } from '@/features/conversation/timeline/Timeline';
import { addComment } from '@/github/mutations';
import { commitsQuery, reviewCommentsQuery, timelineQuery } from '@/github/queries';
import type { PullRequest, PullRequestRef } from '@/github/types';
import { buildTimeline } from './buildTimeline';
import { conversationDraftKey } from './conversationDraftKey';
import './ConversationTab.css';

interface ConversationTabProps {
  pullRequestRef: PullRequestRef;
  /** Undefined while it loads. */
  pullRequest: PullRequest | undefined;
}

/** The first tab: the description and everything said and done since, with the sidebar beside it. */
export function ConversationTab({ pullRequestRef, pullRequest }: ConversationTabProps) {
  const timeline = useQuery(timelineQuery(pullRequestRef));
  const reviewComments = useQuery(reviewCommentsQuery(pullRequestRef));
  const commits = useQuery(commitsQuery(pullRequestRef));
  if (!pullRequest) return <StatusMessage>Loading conversation</StatusMessage>;

  // The commits only add avatars, so the conversation does not wait for them.
  const items =
    timeline.data && reviewComments.data
      ? buildTimeline(timeline.data, reviewComments.data, commits.data ?? [])
      : undefined;
  const error = timeline.error ?? reviewComments.error;
  const retry = () => void Promise.all([timeline.refetch(), reviewComments.refetch()]);

  return (
    <div className="conversation page-column">
      <div className="conversation-main">
        {/* The description is in hand already. It shows while the rest loads under it. */}
        <Timeline pullRequest={pullRequest} items={items ?? []} />
        {error ? (
          <LoadError error={error} onRetry={retry} />
        ) : (
          !items && <StatusMessage>Loading the rest of the conversation</StatusMessage>
        )}
        {items && (
          <section className="add-comment">
            <h2>Add a comment</h2>
            <CommentComposer
              draftKey={conversationDraftKey(pullRequestRef)}
              label="Add your comment here"
              actions={[{ label: 'Comment', run: text => addComment(pullRequestRef, text) }]}
            />
          </section>
        )}
      </div>
      <ConversationSidebar pullRequest={pullRequest} events={timeline.data ?? []} />
    </div>
  );
}
