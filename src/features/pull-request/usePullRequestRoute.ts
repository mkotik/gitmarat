import { useParams } from 'react-router';
import type { PullRequestTab } from '@/github/pullRequestUrl';
import type { PullRequestRef } from '@/github/types';

export interface PullRequestRoute {
  pullRequestRef: PullRequestRef;
  tab: PullRequestTab;
}

/** Which pull request and which tab the URL names. Null when it names neither. */
export function usePullRequestRoute(): PullRequestRoute | null {
  const { owner, repo, number, tab: segment } = useParams();
  if (!owner || !repo || !number || !/^\d+$/.test(number)) return null;
  if (segment !== undefined && segment !== 'commits' && segment !== 'files') return null;
  return { pullRequestRef: { owner, repo, number: Number(number) }, tab: segment ?? 'conversation' };
}
