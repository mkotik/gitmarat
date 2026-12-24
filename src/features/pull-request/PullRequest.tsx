import { usePrefetchQuery, useQuery } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { LoadError } from '@/components/LoadError';
import { StatusMessage } from '@/components/StatusMessage';
import { CommitsTab } from '@/features/commits/CommitsTab';
import { ConversationTab } from '@/features/conversation/ConversationTab';
import { PullRequestContext } from '@/github/PullRequestContext';
import type { PullRequestTab } from '@/github/pullRequestUrl';
import {
  commitsQuery,
  diffQuery,
  pullRequestQuery,
  reviewCommentsQuery,
  threadResolutionsQuery,
  timelineQuery,
  viewerQuery,
} from '@/github/queries';
import { useSignedIn } from '@/github/tokenStore';
import type { PullRequestRef } from '@/github/types';
import { PullRequestHeader } from './PullRequestHeader';
import { PullRequestTabs } from './PullRequestTabs';
import { TabPane } from './TabPane';
import { useScrollPerTab } from './useScrollPerTab';
import './PullRequest.css';

// The files tab is where the heavy code will collect, so it is a download of its own. It starts
// as soon as the page is up, not when the tab is clicked.
const FilesChangedTab = lazy(() =>
  import('@/features/files-changed/FilesChangedTab').then(module => ({ default: module.FilesChangedTab })),
);

interface PullRequestProps {
  pullRequestRef: PullRequestRef;
  tab: PullRequestTab;
}

/**
 * One pull request: its header, its tabs, and the three tab panes, of which one is open.
 */
export function PullRequest({ pullRequestRef, tab }: PullRequestProps) {
  // The header's request is the query below. The rest start here, side by side with it.
  usePrefetchQuery(timelineQuery(pullRequestRef));
  usePrefetchQuery(reviewCommentsQuery(pullRequestRef));
  usePrefetchQuery(commitsQuery(pullRequestRef));
  usePrefetchQuery(diffQuery(pullRequestRef));
  const signedIn = useSignedIn();
  useQuery({ ...viewerQuery, enabled: signedIn, notifyOnChangeProps: [] });
  useQuery({ ...threadResolutionsQuery(pullRequestRef), enabled: signedIn, notifyOnChangeProps: [] });
  const { data: pullRequest, error, refetch } = useQuery(pullRequestQuery(pullRequestRef));

  useScrollPerTab(tab);
  const { owner, repo, number } = pullRequestRef;
  const name = `Pull Request #${number} · ${owner}/${repo}`;
  const title = pullRequest ? `${pullRequest.title} by ${pullRequest.user.login} · ${name}` : name;

  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;

  return (
    <PullRequestContext value={pullRequestRef}>
      <div className="pull-request">
        <title>{title}</title>
        <PullRequestHeader pullRequestRef={pullRequestRef} pullRequest={pullRequest} />
        <PullRequestTabs pullRequestRef={pullRequestRef} pullRequest={pullRequest} />
        <main>
          <TabPane open={tab === 'conversation'}>
            <ConversationTab pullRequestRef={pullRequestRef} pullRequest={pullRequest} />
          </TabPane>
          <TabPane open={tab === 'commits'}>
            <CommitsTab pullRequestRef={pullRequestRef} />
          </TabPane>
          <TabPane open={tab === 'files'}>
            <Suspense fallback={<StatusMessage>Loading files</StatusMessage>}>
              <FilesChangedTab pullRequestRef={pullRequestRef} open={tab === 'files'} />
            </Suspense>
          </TabPane>
        </main>
      </div>
    </PullRequestContext>
  );
}
