import { github, WITH_HTML } from './client';
import { reviewCommentsQuery, threadResolutionsQuery, timelineQuery } from './queries';
import { queryClient } from './queryClient';
import type { DiffSide, PullRequestRef, ReactionContent, ReviewComment, TimelineComment } from './types';

/*
 * Everything the app writes to GitHub. Each of these fails with an error that `describeError`
 * puts into words. What GitHub answers goes on screen at once, and then what it touched is
 * loaded again.
 */

/** The lines of a file that a comment is about: one, or several when there is a start. */
export interface CommentedLines {
  line: number;
  side: DiffSide;
  start_line?: number;
  start_side?: DiffSide;
}

/** Something people wrote that can be changed later. */
export interface Written {
  /** A comment on the pull request, one on its diff, what a review says, or the description. */
  kind: 'comment' | 'line-comment' | 'review' | 'description';
  id: number;
}

/** Loads the conversation again. The diff and the commits do not change by talking about them. */
function reload({ owner, repo, number }: PullRequestRef): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: ['pull-request', owner, repo, number],
    predicate: ({ queryKey }) => queryKey[4] !== 'diff' && queryKey[4] !== 'commits',
  });
}

/** Comments on the pull request as a whole. */
export async function addComment(pullRequestRef: PullRequestRef, body: string): Promise<void> {
  const { owner, repo, number } = pullRequestRef;
  const { data } = await github.request('POST /repos/{owner}/{repo}/issues/{issue_number}/comments', {
    owner,
    repo,
    issue_number: number,
    body,
    mediaType: WITH_HTML,
  });
  const comment = { ...data, event: 'commented' } as TimelineComment;
  queryClient.setQueryData(timelineQuery(pullRequestRef).queryKey, events => events && [...events, comment]);
  void reload(pullRequestRef);
}

function showLineComment(pullRequestRef: PullRequestRef, comment: ReviewComment): void {
  queryClient.setQueryData(
    reviewCommentsQuery(pullRequestRef).queryKey,
    comments => comments && [...comments, comment],
  );
  void reload(pullRequestRef);
}

/** Comments on lines of a file, or on the whole file when there are no lines. */
export async function addLineComment(
  pullRequestRef: PullRequestRef,
  commit: string,
  path: string,
  lines: CommentedLines | null,
  body: string,
): Promise<void> {
  const { owner, repo, number } = pullRequestRef;
  const { data } = await github.request('POST /repos/{owner}/{repo}/pulls/{pull_number}/comments', {
    owner,
    repo,
    pull_number: number,
    body,
    path,
    commit_id: commit,
    ...(lines ?? { subject_type: 'file' }),
    mediaType: WITH_HTML,
  });
  showLineComment(pullRequestRef, data as ReviewComment);
}

/** Replies in a thread on the diff. `thread` is the id of the comment that started it. */
export async function reply(pullRequestRef: PullRequestRef, thread: number, body: string): Promise<void> {
  const { owner, repo, number } = pullRequestRef;
  const { data } = await github.request(
    'POST /repos/{owner}/{repo}/pulls/{pull_number}/comments/{comment_id}/replies',
    { owner, repo, pull_number: number, comment_id: thread, body, mediaType: WITH_HTML },
  );
  showLineComment(pullRequestRef, data as ReviewComment);
}

export async function edit(pullRequestRef: PullRequestRef, { kind, id }: Written, body: string): Promise<void> {
  const { owner, repo, number } = pullRequestRef;
  switch (kind) {
    case 'comment':
      await github.request('PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}', {
        owner,
        repo,
        comment_id: id,
        body,
      });
      break;
    case 'line-comment':
      await github.request('PATCH /repos/{owner}/{repo}/pulls/comments/{comment_id}', {
        owner,
        repo,
        comment_id: id,
        body,
      });
      break;
    case 'review':
      await github.request('PUT /repos/{owner}/{repo}/pulls/{pull_number}/reviews/{review_id}', {
        owner,
        repo,
        pull_number: number,
        review_id: id,
        body,
      });
      break;
    case 'description':
      await github.request('PATCH /repos/{owner}/{repo}/pulls/{pull_number}', {
        owner,
        repo,
        pull_number: number,
        body,
      });
  }
  await reload(pullRequestRef);
}

/** Where comments of the two kinds that can be deleted and reacted to are in the API. */
const commentRoutes = { comment: 'issues', 'line-comment': 'pulls' } as const;

/** What can be deleted and reacted to. What a review says and the description can only be changed. */
export interface WrittenComment extends Written {
  kind: keyof typeof commentRoutes;
}

export function isComment(written: Written): written is WrittenComment {
  return written.kind in commentRoutes;
}

/** Deletes a comment. */
export async function remove(pullRequestRef: PullRequestRef, { kind, id }: WrittenComment): Promise<void> {
  const { owner, repo } = pullRequestRef;
  const route = `DELETE /repos/{owner}/{repo}/${commentRoutes[kind]}/comments/{comment_id}` as const;
  await github.request(route, { owner, repo, comment_id: id });
  await reload(pullRequestRef);
}

/** Adds the reader's reaction to a comment, or takes it back when it was there. */
export async function toggleReaction(
  pullRequestRef: PullRequestRef,
  { kind, id }: WrittenComment,
  content: ReactionContent,
): Promise<void> {
  const { owner, repo } = pullRequestRef;
  const path = `/repos/{owner}/{repo}/${commentRoutes[kind]}/comments/{comment_id}/reactions` as const;
  const { status, data } = await github.request(`POST ${path}`, { owner, repo, comment_id: id, content });
  // GitHub answers 200 instead of 201 when the reaction was there already, and says which it is.
  if (status === 200) {
    await github.request(`DELETE ${path}/{reaction_id}`, { owner, repo, comment_id: id, reaction_id: data.id });
  }
  await reload(pullRequestRef);
}

export type ReviewEvent = 'COMMENT' | 'APPROVE' | 'REQUEST_CHANGES';

export interface ReviewLineComment extends CommentedLines {
  path: string;
  body: string;
}

/** Sends a review: a verdict, what it says, and comments on lines, all at once. */
export async function submitReview(
  pullRequestRef: PullRequestRef,
  commit: string,
  event: ReviewEvent,
  body: string,
  comments: ReviewLineComment[],
): Promise<void> {
  const { owner, repo, number } = pullRequestRef;
  await github.request('POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews', {
    owner,
    repo,
    pull_number: number,
    commit_id: commit,
    event,
    body,
    comments,
  });
  await reload(pullRequestRef);
}

/** Resolves a thread, or opens it again. */
export async function setResolved(
  pullRequestRef: PullRequestRef,
  thread: number,
  nodeId: string,
  resolved: boolean,
): Promise<void> {
  const mutation = resolved ? 'resolveReviewThread' : 'unresolveReviewThread';
  await github.graphql(`mutation($id: ID!) { ${mutation}(input: { threadId: $id }) { thread { id } } }`, {
    id: nodeId,
  });
  queryClient.setQueryData(
    threadResolutionsQuery(pullRequestRef).queryKey,
    known => known && { ...known, [thread]: { ...known[thread], resolved } },
  );
}
