import { queryOptions } from '@tanstack/react-query';
import { github, listAll, WITH_HTML } from './client';
import type { Commit, PullRequest, PullRequestRef, ReviewComment, TimelineEvent, User } from './types';

/*
 * Everything the app loads from GitHub: five requests for a pull request, each cached by name.
 * The page starts all five as it opens, whichever tab is showing, so the other tabs are ready
 * before they are clicked. With a token there are two more, for what only someone signed in can
 * do: who they are, and which threads are resolved.
 */

function keyOf({ owner, repo, number }: PullRequestRef, part: string) {
  return ['pull-request', owner, repo, number, part] as const;
}

/** Title, state, branches, counts and the description. The header and all three tabs read it. */
export function pullRequestQuery(pullRequestRef: PullRequestRef) {
  const { owner, repo, number } = pullRequestRef;
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'summary'),
    queryFn: async ({ signal }): Promise<PullRequest> => {
      const { data } = await github.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
        owner,
        repo,
        pull_number: number,
        mediaType: WITH_HTML,
        request: { signal },
      });
      return data as PullRequest;
    },
  });
}

/** Conversation: what happened, in order. Comments, reviews, commits, merges and the rest. */
export function timelineQuery(pullRequestRef: PullRequestRef) {
  const { owner, repo, number } = pullRequestRef;
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'timeline'),
    queryFn: ({ signal }) =>
      listAll<TimelineEvent>(
        '/repos/{owner}/{repo}/issues/{issue_number}/timeline',
        { owner, repo, issue_number: number },
        signal,
      ),
  });
}

/** The comments made on lines of the diff. The timeline leaves them out. */
export function reviewCommentsQuery(pullRequestRef: PullRequestRef) {
  const { owner, repo, number } = pullRequestRef;
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'review-comments'),
    queryFn: ({ signal }) =>
      listAll<ReviewComment>(
        '/repos/{owner}/{repo}/pulls/{pull_number}/comments',
        { owner, repo, pull_number: number },
        signal,
      ),
  });
}

/** Commits. */
export function commitsQuery(pullRequestRef: PullRequestRef) {
  const { owner, repo, number } = pullRequestRef;
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'commits'),
    queryFn: ({ signal }) =>
      listAll<Commit>(
        '/repos/{owner}/{repo}/pulls/{pull_number}/commits',
        { owner, repo, pull_number: number },
        signal,
      ),
  });
}

/** Files changed: the text of `git diff`. */
export function diffQuery(pullRequestRef: PullRequestRef) {
  const { owner, repo, number } = pullRequestRef;
  return queryOptions({
    queryKey: keyOf(pullRequestRef, 'diff'),
    queryFn: async ({ signal }) => {
      const { data } = await github.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
        owner,
        repo,
        pull_number: number,
        mediaType: { format: 'diff' },
        request: { signal },
      });
      // Asked for as a diff the answer is text, which the types do not know.
      return data as unknown as string;
    },
  });
}

/** Whose token it is. Only ask with one. */
export const viewerQuery = queryOptions({
  queryKey: ['viewer'],
  queryFn: async ({ signal }): Promise<User> => (await github.request('GET /user', { request: { signal } })).data,
  staleTime: Infinity,
});

/** How GitHub draws some markdown. */
export function markdownQuery({ owner, repo }: PullRequestRef, text: string) {
  return queryOptions({
    queryKey: ['markdown', owner, repo, text],
    queryFn: async ({ signal }): Promise<string> => {
      const { data } = await github.request('POST /markdown', {
        text,
        mode: 'gfm',
        context: `${owner}/${repo}`,
        request: { signal },
      });
      return data;
    },
    enabled: text.trim() !== '',
    staleTime: Infinity,
  });
}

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
        const page: ThreadsPage = await github.graphql<ThreadsPage>(THREADS, { ...pullRequestRef, after });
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
