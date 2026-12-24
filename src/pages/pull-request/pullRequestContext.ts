import { createContext, use } from 'react';
import type { PullRequestRef } from '@/github/types';

/** The pull request the page is about, for the parts deep inside it that write to it. */
export const PullRequestContext = createContext<PullRequestRef | null>(null);

export function usePullRequestRef(): PullRequestRef {
  return use(PullRequestContext)!;
}
