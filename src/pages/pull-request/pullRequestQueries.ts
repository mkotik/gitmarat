import { queryOptions } from '@tanstack/react-query';
import { openDiff, startDiffWorker, type Diff } from '@/diff/openDiff';
import { AS_DIFF, getAllPages, getJson, getText, graphql } from '@/github/client';
import type { Commit, PullRequest, PullRequestRef, ReviewComment, TimelineEvent, User } from '@/github/types';

/*
 * Everything the pull request page loads from GitHub: five requests, each cached by name. The
 * page starts all five as it opens, whichever tab is showing, so the other tabs are ready
 * before they are clicked. With a token there are two more, for what only someone signed in can
 * do: who they are, and which threads are resolved.
 */

export function apiPath({ owner, repo }: PullRequestRef): string {
  return `/repos/${owner}/${repo}`;
}

function keyOf({ owner, repo, number }: PullRequestRef, part: string) {
  return ['pull-request', owner, repo, number, part] as const;
}

/** Title, state, branches, counts and the description. The header and all three tabs read it. */
export function pullRequestQuery(pullRequestRef: PullRequestRef) {
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'summary'),
    queryFn: ({ signal }) => getJson<PullRequest>(`${apiPath(pullRequestRef)}/pulls/${pullRequestRef.number}`, signal),
  });
}

/** Conversation: what happened, in order. Comments, reviews, commits, merges and the rest. */
export function timelineQuery(pullRequestRef: PullRequestRef) {
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'timeline'),
    queryFn: ({ signal }) =>
      getAllPages<TimelineEvent>(`${apiPath(pullRequestRef)}/issues/${pullRequestRef.number}/timeline`, signal),
  });
}

/** Conversation: the comments made on lines of the diff. The timeline leaves them out. */
export function reviewCommentsQuery(pullRequestRef: PullRequestRef) {
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'review-comments'),
    queryFn: ({ signal }) =>
      getAllPages<ReviewComment>(`${apiPath(pullRequestRef)}/pulls/${pullRequestRef.number}/comments`, signal),
  });
}

/** Commits. */
export function commitsQuery(pullRequestRef: PullRequestRef) {
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'commits'),
    queryFn: ({ signal }) =>
      getAllPages<Commit>(`${apiPath(pullRequestRef)}/pulls/${pullRequestRef.number}/commits`, signal),
  });
}

/** Files changed: the diff, handed to the worker as soon as it arrives. */
export function diffQuery(pullRequestRef: PullRequestRef) {
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'diff'),
    queryFn: async ({ signal, client, queryKey }): Promise<Diff> => {
      // The worker loads while GitHub answers.
      startDiffWorker();
      const text = await getText(`${apiPath(pullRequestRef)}/pulls/${pullRequestRef.number}`, AS_DIFF, signal);
      // Loading again mostly finds the same diff. Keeping the one in use keeps its rows on screen.
      const inUse = client.getQueryData<Diff>(queryKey);
      return inUse?.text === text ? inUse : openDiff(text);
    },
    // A Diff is an object with a life of its own, not data to be merged field by field.
    structuralSharing: false,
  });
}

/** Whose token it is. Only ask with one. */
export const viewerQuery = queryOptions({
  queryKey: ['viewer'],
  queryFn: ({ signal }) => getJson<User>('/user', signal),
  staleTime: Infinity,
});

/** Whether a thread is resolved, and what the reader may do about it. */
export interface ThreadResolution {
  /** The thread's id in GraphQL, which is where threads can be resolved. */
  nodeId: string;
  resolved: boolean;
  viewerCanChange: boolean;
}

interface ThreadsPage {
  repository: {
    pullRequest: {
      reviewThreads: {
        nodes: {
          id: string;
          isResolved: boolean;
          viewerCanResolve: boolean;
          viewerCanUnresolve: boolean;
          comments: { nodes: { databaseId: number }[] };
        }[];
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
      };
    };
  };
}

const THREADS = `query($owner: String!, $repo: String!, $number: Int!, $after: String) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      reviewThreads(first: 100, after: $after) {
        nodes { id isResolved viewerCanResolve viewerCanUnresolve comments(first: 1) { nodes { databaseId } } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}`;

/** Which threads are resolved, by the id of the comment that started each. Only ask with a token. */
export function threadResolutionsQuery(pullRequestRef: PullRequestRef) {
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'thread-resolutions'),
    queryFn: async (): Promise<Record<number, ThreadResolution>> => {
      const resolutions: Record<number, ThreadResolution> = {};
      let after: string | null = null;
      do {
        const page: ThreadsPage = await graphql<ThreadsPage>(THREADS, { ...pullRequestRef, after });
        const { nodes, pageInfo } = page.repository.pullRequest.reviewThreads;
        for (const { id, isResolved, viewerCanResolve, viewerCanUnresolve, comments } of nodes) {
          const first = comments.nodes[0];
          if (!first) continue;
          resolutions[first.databaseId] = {
            nodeId: id,
            resolved: isResolved,
            viewerCanChange: isResolved ? viewerCanUnresolve : viewerCanResolve,
          };
        }
        after = pageInfo.hasNextPage ? pageInfo.endCursor : null;
      } while (after);
      return resolutions;
    },
  });
}
