import { useParams } from 'react-router';
import type { PullRequestRef } from '@/github/types';

export type PullRequestTab = 'conversation' | 'commits' | 'files';

/** The URL of a pull request's tab. They are GitHub's: Conversation has nothing after the number. */
export function pullRequestPath(pullRequestRef: PullRequestRef, tab: PullRequestTab = 'conversation'): string {
  const { owner, repo, number } = pullRequestRef;
  const conversation = `/${owner}/${repo}/pull/${number}`;
  return tab === 'conversation' ? conversation : `${conversation}/${tab}`;
}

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
