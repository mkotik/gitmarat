import { useState } from 'react';
import { NotFoundPage } from '@/app/NotFoundPage';
import type { PullRequestTab } from '@/github/pullRequestUrl';
import type { PullRequestRef } from '@/github/types';
import { PullRequest } from './PullRequest';
import { usePullRequestRoute } from './usePullRequestRoute';

/** The page at /:owner/:repo/pull/:number and its tabs. */
export function PullRequestPage() {
  const route = usePullRequestRoute();
  if (!route) return <NotFoundPage />;
  const { owner, repo, number } = route.pullRequestRef;
  // The key starts the page over for another pull request, and keeps it when only the tab changes.
  return <OnePullRequest key={`${owner}/${repo}#${number}`} {...route} />;
}

interface OnePullRequestProps {
  pullRequestRef: PullRequestRef;
  tab: PullRequestTab;
}

/** Holds on to the first `pullRequestRef`, so a change of tab or fragment hands no new one to the tabs. */
function OnePullRequest({ pullRequestRef, tab }: OnePullRequestProps) {
  const [sameRef] = useState(pullRequestRef);
  return <PullRequest pullRequestRef={sameRef} tab={tab} />;
}
