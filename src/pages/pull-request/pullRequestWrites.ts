import { graphql, send } from '@/github/client';
import { queryClient } from '@/github/queryClient';
import type { DiffSide, PullRequestRef, ReactionContent, ReviewComment, TimelineComment } from '@/github/types';
import { apiPath, reviewCommentsQuery, threadResolutionsQuery, timelineQuery } from './pullRequestQueries';

/*
 * Everything the page writes to GitHub. Each of these fails with a `GitHubError` that says why.
 * What GitHub answers goes on screen at once, and then what it touched is loaded again.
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
  const path = `${apiPath(pullRequestRef)}/issues/${pullRequestRef.number}/comments`;
  const comment = (await (await send('POST', path, { body })).json()) as TimelineComment;
  queryClient.setQueryData(
    timelineQuery(pullRequestRef).queryKey,
    events => events && [...events, { ...comment, event: 'commented' as const }],
  );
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
  const response = await send('POST', `${apiPath(pullRequestRef)}/pulls/${pullRequestRef.number}/comments`, {
    body,
    path,
    commit_id: commit,
    ...(lines ?? { subject_type: 'file' }),
  });
  showLineComment(pullRequestRef, (await response.json()) as ReviewComment);
}

/** Replies in a thread on the diff. `thread` is the id of the comment that started it. */
export async function reply(pullRequestRef: PullRequestRef, thread: number, body: string): Promise<void> {
  const path = `${apiPath(pullRequestRef)}/pulls/${pullRequestRef.number}/comments/${thread}/replies`;
  showLineComment(pullRequestRef, (await (await send('POST', path, { body })).json()) as ReviewComment);
}

function pathOf(pullRequestRef: PullRequestRef, { kind, id }: Written): string {
  const repository = apiPath(pullRequestRef);
  const pull = `${repository}/pulls/${pullRequestRef.number}`;
  switch (kind) {
    case 'comment':
      return `${repository}/issues/comments/${id}`;
    case 'line-comment':
      return `${repository}/pulls/comments/${id}`;
    case 'review':
      return `${pull}/reviews/${id}`;
    case 'description':
      return pull;
  }
}

export async function edit(pullRequestRef: PullRequestRef, written: Written, body: string): Promise<void> {
  await send(written.kind === 'review' ? 'PUT' : 'PATCH', pathOf(pullRequestRef, written), { body });
  await reload(pullRequestRef);
}

/** Deletes a comment. What a review says and the description can only be changed. */
export async function remove(pullRequestRef: PullRequestRef, written: Written): Promise<void> {
  await send('DELETE', pathOf(pullRequestRef, written));
  await reload(pullRequestRef);
}

/** Adds the reader's reaction to a comment, or takes it back when it was there. */
export async function toggleReaction(
  pullRequestRef: PullRequestRef,
  written: Written,
  content: ReactionContent,
): Promise<void> {
  const path = `${pathOf(pullRequestRef, written)}/reactions`;
  const response = await send('POST', path, { content });
  // GitHub answers 200 instead of 201 when the reaction was there already, and says which it is.
  if (response.status === 200) await send('DELETE', `${path}/${((await response.json()) as { id: number }).id}`);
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
  await send('POST', `${apiPath(pullRequestRef)}/pulls/${pullRequestRef.number}/reviews`, {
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
  await graphql(`mutation($id: ID!) { ${mutation}(input: { threadId: $id }) { thread { id } } }`, { id: nodeId });
  queryClient.setQueryData(
    threadResolutionsQuery(pullRequestRef).queryKey,
    known => known && { ...known, [thread]: { ...known[thread], resolved } },
  );
}

/** How GitHub will draw some markdown. */
export async function previewMarkdown({ owner, repo }: PullRequestRef, text: string): Promise<string> {
  const response = await send('POST', '/markdown', { text, mode: 'gfm', context: `${owner}/${repo}` });
  return response.text();
}
