import { usePrefetchQuery, useQuery } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { useGitHubSession } from '@/github/session';
import type { PullRequestRef } from '@/github/types';
import { useDocumentTitle } from '@/shared/useDocumentTitle';
import { CommitsTab } from './commits/CommitsTab';
import { LoadError } from './components/LoadError';
import { TabStatus } from './components/TabStatus';
import { ConversationTab } from './conversation/ConversationTab';
import { PullRequestHeader } from './header/PullRequestHeader';
import { TabNav } from './header/TabNav';
import { PullRequestContext } from './pullRequestContext';
import {
  commitsQuery,
  diffQuery,
  pullRequestQuery,
  reviewCommentsQuery,
  threadResolutionsQuery,
  timelineQuery,
  viewerQuery,
} from './pullRequestQueries';
import type { PullRequestTab } from './pullRequestRoute';
import { TabPane } from './TabPane';
import { useScrollPerTab } from './useScrollPerTab';
import './PullRequest.css';

// The files tab is where the heavy code will collect, so it is a download of its own. It starts
// as soon as the page is up, not when the tab is clicked.
const FilesChangedTab = lazy(() =>
  import('./files-changed/FilesChangedTab').then(module => ({ default: module.FilesChangedTab })),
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
  const signedIn = useGitHubSession(session => session.token !== null);
  useQuery({ ...viewerQuery, enabled: signedIn, notifyOnChangeProps: [] });
  useQuery({ ...threadResolutionsQuery(pullRequestRef), enabled: signedIn, notifyOnChangeProps: [] });
  const { data: pullRequest, error, refetch } = useQuery(pullRequestQuery(pullRequestRef));

  useScrollPerTab(tab);
  const { owner, repo, number } = pullRequestRef;
  const name = `Pull Request #${number} · ${owner}/${repo}`;
  useDocumentTitle(pullRequest ? `${pullRequest.title} by ${pullRequest.user.login} · ${name}` : name);

  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;

  return (
    <PullRequestContext value={pullRequestRef}>
      <div className="pull-request">
        <PullRequestHeader pullRequestRef={pullRequestRef} pullRequest={pullRequest} />
        <TabNav pullRequestRef={pullRequestRef} pullRequest={pullRequest} />
        <main>
          <TabPane open={tab === 'conversation'}>
            <ConversationTab pullRequestRef={pullRequestRef} pullRequest={pullRequest} />
          </TabPane>
          <TabPane open={tab === 'commits'}>
            <CommitsTab pullRequestRef={pullRequestRef} />
          </TabPane>
          <TabPane open={tab === 'files'}>
            <Suspense fallback={<TabStatus>Loading files</TabStatus>}>
              <FilesChangedTab pullRequestRef={pullRequestRef} open={tab === 'files'} />
            </Suspense>
          </TabPane>
        </main>
      </div>
    </PullRequestContext>
  );
}
